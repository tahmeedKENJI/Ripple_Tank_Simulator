// Drawn curves: Doppler Zone paths (which carry a moving point source,
// receiver or obstacle) and the curves of curve arrays (sources or
// receivers spread along a curve).
//
// A curve is part of an object record (type 'path', 'curvesrc' or
// 'curverx', see objects.js). Its shape is stored in the object's local
// frame (origin at its pivot, rotated by o.angle). Paths have their pivot at
// the drawing's centre; curve arrays (pivotAt: 'start') at the curve's start.
//   shape 'line'   pts: [[x, y], [x, y]]
//   shape 'circle' r; centre at the pivot, or at (-r, 0) when the pivot is
//                  the start; starts at angle 0, runs clockwise on screen
//   shape 'pen'    anchors: [{ x, y, ix, iy, ox, oy }] (in / out Bezier
//                  handles as offsets from the anchor), closed: bool
//   shape 'free'   pts: [[x, y], ...] (a simplified freehand stroke)
//
// For motion every shape is sampled into a world-space polyline with
// cumulative arc length (cached until invalidate()). The mover keeps an arc
// position s, a speed v and a direction, advanced once per solver step.
(function () {
  const K = RT.const;
  const clamp = RT.clamp;
  // Top speed, mm/s: Mach 2 in open water, which is one cell per step at any wave speed.
  const vmax = () => 2 * RT.const.C_CELLS;

  const polyCache = new WeakMap(); // record -> { xy, cum, length, closed }
  const movers = new WeakMap();    // record -> { s, v, dir }

  // ------------------------------------------------------------- geometry

  const bez = (p0, p1, p2, p3, t) => {
    const u = 1 - t;
    return [
      u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
      u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1],
    ];
  };
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

  /** Is the shape a closed loop? */
  const isClosed = (o) => o.shape === 'circle' || (o.shape === 'pen' && o.closed && (o.anchors || []).length > 2);

  /** Sample the shape in local coordinates (closed loops repeat their first point). */
  function localSamples(o) {
    switch (o.shape) {
      case 'circle': {
        const r = Math.max(1, o.r);
        const cx = o.pivotAt === 'start' ? -r : 0;
        const n = Math.max(32, Math.ceil((2 * Math.PI * r) / 2));
        const out = [];
        for (let k = 0; k <= n; k++) { const a = (2 * Math.PI * k) / n; out.push([cx + r * Math.cos(a), r * Math.sin(a)]); }
        return out;
      }
      case 'pen': {
        const A = o.anchors || [];
        if (A.length < 2) return A.map((a) => [a.x, a.y]);
        const out = [[A[0].x, A[0].y]];
        const seg = (a, b) => {
          const p0 = [a.x, a.y], p1 = [a.x + a.ox, a.y + a.oy], p2 = [b.x + b.ix, b.y + b.iy], p3 = [b.x, b.y];
          const est = dist(p0, p1) + dist(p1, p2) + dist(p2, p3);
          const n = Math.max(6, Math.ceil(est / 2));
          for (let k = 1; k <= n; k++) out.push(bez(p0, p1, p2, p3, k / n));
        };
        for (let i = 0; i < A.length - 1; i++) seg(A[i], A[i + 1]);
        if (isClosed(o)) seg(A[A.length - 1], A[0]);
        return out;
      }
      default: // 'line' and 'free'
        return (o.pts || []).map((p) => [p[0], p[1]]);
    }
  }

  /** World polyline with cumulative arc length, cached per record. */
  function poly(o) {
    let P = polyCache.get(o);
    if (P) return P;
    const loc = localSamples(o);
    const n = loc.length;
    const xy = new Float64Array(2 * n), cum = new Float64Array(n);
    for (let k = 0; k < n; k++) {
      const [wx, wy] = RT.objects.toWorld(o, loc[k][0], loc[k][1]);
      xy[2 * k] = wx; xy[2 * k + 1] = wy;
      if (k > 0) cum[k] = cum[k - 1] + Math.hypot(wx - xy[2 * k - 2], wy - xy[2 * k - 1]);
    }
    P = { xy, cum, n, length: n > 1 ? cum[n - 1] : 0, closed: isClosed(o) };
    polyCache.set(o, P);
    return P;
  }

  /** Forget the cached polyline after an edit; keep the mover on the path. */
  function invalidate(o) {
    polyCache.delete(o);
    const m = movers.get(o);
    if (m) m.s = clamp(m.s, 0, poly(o).length);
  }

  /** World point at arc length s (clamped). */
  function pointAt(o, s) {
    const P = poly(o);
    if (P.n === 0) return [o.x, o.y];
    if (P.n === 1 || !(P.length > 0)) return [P.xy[0], P.xy[1]];
    s = clamp(s, 0, P.length);
    let lo = 0, hi = P.n - 1;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (P.cum[mid] <= s) lo = mid; else hi = mid; }
    const seg = P.cum[hi] - P.cum[lo] || 1;
    const t = (s - P.cum[lo]) / seg;
    return [P.xy[2 * lo] + (P.xy[2 * hi] - P.xy[2 * lo]) * t, P.xy[2 * lo + 1] + (P.xy[2 * hi + 1] - P.xy[2 * lo + 1]) * t];
  }

  /** Shortest distance from a world point to the path. */
  function distanceTo(o, wx, wy) {
    const P = poly(o);
    let best = Infinity;
    for (let k = 0; k < P.n - 1; k++) {
      const ax = P.xy[2 * k], ay = P.xy[2 * k + 1], bx = P.xy[2 * k + 2], by = P.xy[2 * k + 3];
      const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
      const t = l2 > 0 ? clamp(((wx - ax) * dx + (wy - ay) * dy) / l2, 0, 1) : 0;
      best = Math.min(best, Math.hypot(wx - ax - dx * t, wy - ay - dy * t));
    }
    if (P.n === 1) best = Math.hypot(wx - P.xy[0], wy - P.xy[1]);
    return best;
  }

  /** Radius around the pivot that contains the whole path. */
  function boundRadius(o) {
    const P = poly(o);
    let r = 4;
    for (let k = 0; k < P.n; k++) r = Math.max(r, Math.hypot(P.xy[2 * k] - o.x, P.xy[2 * k + 1] - o.y));
    return r;
  }

  /** Ramer-Douglas-Peucker simplification of a freehand stroke. */
  function simplify(pts, tol) {
    if (pts.length < 3) return pts.slice();
    const keep = new Uint8Array(pts.length);
    keep[0] = keep[pts.length - 1] = 1;
    const stack = [[0, pts.length - 1]];
    while (stack.length) {
      const [a, b] = stack.pop();
      let far = -1, fd = tol;
      const [ax, ay] = pts[a], [bx, by] = pts[b];
      const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy);
      for (let i = a + 1; i < b; i++) {
        // Distance to the chord, or to its start when the stroke closes on itself.
        const d = len > 1e-9 ? Math.abs((pts[i][0] - ax) * dy - (pts[i][1] - ay) * dx) / len : Math.hypot(pts[i][0] - ax, pts[i][1] - ay);
        if (d > fd) { fd = d; far = i; }
      }
      if (far >= 0) { keep[far] = 1; stack.push([a, far], [far, b]); }
    }
    return pts.filter((_, i) => keep[i]);
  }

  // ------------------------------------------------------------- creation

  const centreOf = (pts) => {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [x, y] of pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    return [(x0 + x1) / 2, (y0 + y1) / 2];
  };

  /**
   * Turn a finished drawing (world coordinates) into { x, y, opts } for
   * RT.objects.create: the pivot sits at the drawing's centre, or with
   * pivot 'start' at the curve's start, and the shape is stored relative to it.
   */
  function fromDrawing(d, pivot = 'centre') {
    if (pivot === 'start') {
      if (d.shape === 'circle') return { x: d.c[0] + d.r, y: d.c[1], opts: { shape: 'circle', r: d.r, pivotAt: 'start' } };
      if (d.shape === 'line') return { x: d.a[0], y: d.a[1], opts: { shape: 'line', pts: [[0, 0], [d.b[0] - d.a[0], d.b[1] - d.a[1]]], pivotAt: 'start' } };
      if (d.shape === 'pen') {
        const [cx, cy] = [d.anchors[0].x, d.anchors[0].y];
        const anchors = d.anchors.map((a) => ({ x: a.x - cx, y: a.y - cy, ix: a.ix, iy: a.iy, ox: a.ox, oy: a.oy }));
        return { x: cx, y: cy, opts: { shape: 'pen', anchors, closed: !!d.closed, pivotAt: 'start' } };
      }
      const [cx, cy] = d.pts[0];
      return { x: cx, y: cy, opts: { shape: 'free', pts: d.pts.map(([x, y]) => [x - cx, y - cy]), pivotAt: 'start' } };
    }
    if (d.shape === 'circle') return { x: d.c[0], y: d.c[1], opts: { shape: 'circle', r: d.r } };
    if (d.shape === 'line') {
      const [cx, cy] = [(d.a[0] + d.b[0]) / 2, (d.a[1] + d.b[1]) / 2];
      return { x: cx, y: cy, opts: { shape: 'line', pts: [[d.a[0] - cx, d.a[1] - cy], [d.b[0] - cx, d.b[1] - cy]] } };
    }
    if (d.shape === 'pen') {
      const [cx, cy] = centreOf(d.anchors.map((a) => [a.x, a.y]));
      const anchors = d.anchors.map((a) => ({ x: a.x - cx, y: a.y - cy, ix: a.ix, iy: a.iy, ox: a.ox, oy: a.oy }));
      return { x: cx, y: cy, opts: { shape: 'pen', anchors, closed: !!d.closed } };
    }
    const [cx, cy] = centreOf(d.pts);
    return { x: cx, y: cy, opts: { shape: 'free', pts: d.pts.map(([x, y]) => [x - cx, y - cy]) } };
  }

  // --------------------------------------------------------------- motion

  function mover(o) {
    let m = movers.get(o);
    if (!m) { m = { s: 0, v: clamp(o.speed, 0, vmax()), dir: 1 }; movers.set(o, m); }
    return m;
  }

  /** Back to the start of the path at the start speed. */
  function reset(o) {
    movers.set(o, { s: 0, v: clamp(o.speed, 0, vmax()), dir: 1 });
  }

  /**
   * Advance a carrier by dt seconds. Every pass along the path starts at the
   * set speed; with acceleration the speed changes by accel per second during
   * the pass (capped at VMAX, twice the wave speed). Sweep restarts at the start (a closed path
   * simply loops); oscillate turns round at each end. A decelerating mover
   * that comes to rest ends its pass where it stopped.
   */
  function advance(o, dt) {
    const L = poly(o).length;
    const m = mover(o);
    if (!(L > 0)) return;
    const v0 = clamp(o.speed, 0, vmax());
    const accel = o.motion === 'accel' ? o.accel : 0;
    const oscillate = o.replay === 'oscillate';
    if (accel === 0) m.v = v0;
    else m.v = clamp(m.v + accel * dt, 0, vmax());
    if (m.v <= 0) {
      if (accel < 0 && v0 > 0) { // came to rest: end of this pass
        if (oscillate) m.dir = -m.dir;
        else { m.s = 0; m.dir = 1; }
        m.v = v0;
      }
      return;
    }
    m.s += m.dir * m.v * dt;
    if (m.dir > 0 && m.s >= L) {
      if (oscillate) { m.s = 2 * L - m.s; m.dir = -1; }
      else m.s = poly(o).closed ? m.s - L : 0;
      m.v = v0;
    } else if (m.dir < 0 && m.s <= 0) {
      m.s = -m.s; m.dir = 1; m.v = v0;
    }
    m.s = clamp(m.s, 0, L);
  }

  /** Current world position of the carrier (the path start before it moves). */
  function pos(o) {
    const L = poly(o).length;
    const s = mover(o).s;
    return pointAt(o, o.direction === 'reverse' ? L - s : s);
  }

  /** Unit tangent (direction of travel along the path) at arc length s. */
  function tangentAt(o, s) {
    const L = poly(o).length;
    const a = pointAt(o, Math.max(0, s - 1)), b = pointAt(o, Math.min(L, s + 1));
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [(b[0] - a[0]) / d, (b[1] - a[1]) / d];
  }

  const carries = (o) => o.type === 'path' && o.carries && o.carries !== 'none';

  /**
   * The obstacle a path carries, as an ordinary obstacle record at the
   * carrier's current position: a line stands across the direction of
   * travel (a moving mirror or piston), a box is aligned with it.
   */
  function carriedObstacle(o) {
    const L = poly(o).length, s = mover(o).s;
    const sa = o.direction === 'reverse' ? L - s : s;
    const [x, y] = pointAt(o, sa);
    const [tx, ty] = tangentAt(o, sa);
    const a = Math.atan2(ty, tx);
    const shape = o.obShape || 'line';
    return {
      type: shape, kind: 'obstacle', x, y, angle: shape === 'line' ? a + Math.PI / 2 : a,
      length: o.obLen, thickness: o.obThick, w: o.obW, h: o.obH, r: o.obR,
      material: o.material || 'reflective', n: o.n, reflect: o.reflect,
    };
  }

  /** Stamp every carried obstacle into the solver at its current position. */
  function stampObstacles(objects, sim) {
    let st = null;
    for (const o of objects) {
      if (o.type !== 'path' || o.carries !== 'obstacle') continue;
      const c = RT.objects.obstacleCells(sim, carriedObstacle(o), true);
      if (!st) st = { cells: [], mat: [], c2: [], absorb: [], pdamp: [] };
      for (let k = 0; k < c.cells.length; k++) {
        st.cells.push(c.cells[k]); st.mat.push(c.mat[k]); st.c2.push(c.c2[k]); st.absorb.push(c.absorb[k]); st.pdamp.push(c.pdamp[k]);
      }
    }
    sim.applyDynamic(st);
  }

  /** Advance every carrier, move each moving source's driven cells and each moving obstacle. */
  function advanceAll(objects, sim, dt) {
    let any = false, obstacles = false;
    for (const o of objects) if (carries(o)) { advance(o, dt); any = true; if (o.carries === 'obstacle') obstacles = true; }
    if (obstacles || sim.dynCells.length) stampObstacles(objects, sim);
    if (!any) return;
    for (const el of sim.elements) {
      if (!el.mover) continue;
      const [x, y] = pos(el.mover);
      const b = RT.objects.blob(sim, x, y);
      el.cells = b.cells;
      el.w = b.w;
    }
  }

  /**
   * Positions of a curve array's N elements, equally spaced along the curve
   * by arc length (on a closed curve the last one does not repeat the first).
   */
  function elementPoints(o) {
    const N = Math.max(1, Math.round(o.elements));
    const L = poly(o).length;
    if (N === 1) return [pointAt(o, 0)];
    const step = poly(o).closed ? L / N : L / (N - 1);
    const out = [];
    for (let k = 0; k < N; k++) out.push(pointAt(o, k * step));
    return out;
  }

  function resetAll(objects) {
    for (const o of objects) if (o.type === 'path') reset(o);
  }

  /** Current speed (mm/s) of a carrier. */
  const speedNow = (o) => (carries(o) ? mover(o).v : 0);

  /** One-line description for the Properties panel. */
  function info(o) {
    const L = poly(o).length;
    let s = `Path length ${L.toFixed(0)} mm`;
    if (carries(o)) {
      const v = speedNow(o);
      s += ` · now ${v.toFixed(0)} mm/s (Mach ${(v / K.C_CELLS).toFixed(2)})`;
    }
    return s;
  }

  // -------------------------------------------------------------- editing

  /**
   * Drag handles in local coordinates (see RT.objects.handles). A curve
   * whose pivot is its start has no handle there: dragging the pivot moves it.
   */
  function handles(o) {
    const out = [];
    const fromStart = o.pivotAt === 'start';
    if (o.shape === 'line') {
      o.pts.forEach((p, k) => { if (!(fromStart && k === 0)) out.push({ lx: p[0], ly: p[1], apply: (o, lx, ly) => { o.pts[k] = [lx, ly]; } }); });
    } else if (o.shape === 'circle') {
      if (fromStart) out.push({ lx: -2 * o.r, ly: 0, apply: (o, lx, ly) => { o.r = clamp(Math.hypot(lx, ly) / 2, 3, 1000); } });
      else out.push({ lx: o.r, ly: 0, apply: (o, lx, ly) => { o.r = clamp(Math.hypot(lx, ly), 3, 2000); } });
    } else if (o.shape === 'pen') {
      (o.anchors || []).forEach((a, k) => {
        if (fromStart && k === 0 && !(a.ox || a.oy)) return;
        if (!(fromStart && k === 0)) out.push({
          lx: a.x, ly: a.y,
          apply: (o, lx, ly) => { o.anchors[k].x = lx; o.anchors[k].y = ly; },
        });
        if (a.ox || a.oy) {
          // Bezier handles stay mirrored, so the curve stays smooth at the anchor.
          for (const side of ['o', 'i']) {
            out.push({
              lx: a.x + a[side + 'x'], ly: a.y + a[side + 'y'], ctrl: true, ax: a.x, ay: a.y,
              apply: (o, lx, ly) => {
                const A = o.anchors[k], sx = side === 'o' ? 1 : -1;
                A.ox = sx * (lx - A.x); A.oy = sx * (ly - A.y);
                A.ix = -A.ox; A.iy = -A.oy;
              },
            });
          }
        }
      });
    }
    return out;
  }

  RT.paths = {
    get VMAX() { return vmax(); },
    poly, invalidate, pointAt, distanceTo, boundRadius, simplify, fromDrawing,
    reset, resetAll, advance, advanceAll, pos, tangentAt, speedNow, info, handles, isClosed,
    carriedObstacle, stampObstacles, elementPoints,
  };
})();
