// Tank objects: sources, receivers and obstacles.
//
// Every object is a plain record { id, type, kind, x, y, angle, ...params }
// positioned in grid coordinates (1 unit = 1 cell = 1 mm, y pointing down).
// Shapes are described in the object's local frame (rotated by `angle`) and
// are rasterised into the simulation's media arrays by rasterize().
(function () {
  const K = RT.const;
  const clamp = RT.clamp;

  // Source / receiver colours come from the active theme's palette; each
  // object keeps its palette index so it can be recoloured on a theme change.
  function paletteColor(o) {
    const list = RT.theme.palette[o.kind];
    return list[o.colorIndex % list.length];
  }

  function recolor(objects) {
    for (const o of objects) if (o.kind === 'source' || o.kind === 'receiver') o.color = paletteColor(o);
  }

  const MATERIALS = {
    reflective: { id: 1, label: 'Reflective' },
    opaque: { id: 2, label: 'Opaque (absorbing)' },
    refractive: { id: 3, label: 'Refractive' },
    partial: { id: 4, label: 'Partly reflective', short: 'Partial' },
  };

  // freq / amp / phase are the main tone; `tones` holds any extra tones
  // ({ freq, amp, phase }) for frequency-division multiplexing (FDM).
  // A chirp sweeps the main tone from freq to chirpTo over chirpLen seconds.
  const SOURCE_DEFAULTS = { freq: 15, amp: 1, phase: 0, wave: 'sine', repeat: 1, tones: [], chirpTo: 30, chirpLen: 0.5, farLabel: true, pulseMode: 'auto' };
  const MAX_TONES = 8; // extra tones per source
  const CURVE_DEFAULTS = () => ({ shape: 'line', pts: [[0, 0], [0, 100]], r: 40, anchors: [], closed: false, pivotAt: 'start' });
  // What a path carrying an obstacle carries: its shape and sizes.
  const CARRIED_OBSTACLE = { obShape: 'line', obLen: 40, obThick: 4, obW: 30, obH: 20, obR: 12, material: 'reflective', n: 1.5, reflect: 50 };

  const TYPES = {
    point: { kind: 'source', label: 'Point source', defaults: () => ({ ...SOURCE_DEFAULTS }) },
    array: {
      kind: 'source', label: 'Linear array',
      defaults: () => ({ ...SOURCE_DEFAULTS, length: 100, elements: 51, steer: 0 }),
    },
    linesrc: {
      kind: 'source', label: 'Line source',
      // emit: 'forward' radiates one parallel wavefront toward local +x;
      // 'both' radiates to both sides like a vibrating bar.
      // span: 'full' stretches the line across the whole tank.
      defaults: () => ({ ...SOURCE_DEFAULTS, length: 160, emit: 'forward', span: 'custom' }),
    },
    headlight: {
      kind: 'source', label: 'Parabolic reflector',
      defaults: () => ({ ...SOURCE_DEFAULTS, focal: 10, aperture: 70, thickness: 3 }),
    },
    // A narrow coherent beam: a one-sided line emitter with a Gaussian
    // (TEM00-like) profile across it. width is the 1/e² intensity diameter;
    // focus 'focused' curves the wavefront to converge at focusDist ahead.
    laser: {
      kind: 'source', label: 'Laser',
      defaults: () => ({ ...SOURCE_DEFAULTS, freq: 30, width: 50, focus: 'collimated', focusDist: 160 }),
    },
    receiver: { kind: 'receiver', label: 'Receiver', defaults: () => ({}) },
    // A line of receiver elements along the local y axis. display: how the
    // scope shows it ('stacked' traces or an element x time 'image').
    rxarray: { kind: 'receiver', label: 'Receiver array', defaults: () => ({ length: 120, elements: 16, display: 'stacked' }) },
    line: { kind: 'obstacle', label: 'Line', defaults: () => ({ length: 100, thickness: 3 }) },
    parabola: { kind: 'obstacle', label: 'Parabola', defaults: () => ({ focal: 25, aperture: 120, thickness: 3 }) },
    box: { kind: 'obstacle', label: 'Box', defaults: () => ({ w: 60, h: 40 }) },
    circle: { kind: 'obstacle', label: 'Circle', defaults: () => ({ r: 25 }) },
    lens: { kind: 'obstacle', label: 'Lens', defaults: () => ({ aperture: 110, thickness: 34 }) },
    // A freehand obstacle: a wall along a drawn stroke (pts, local frame,
    // pivot at the drawing's centre). A stroke that ends near its start is
    // closed and can be filled into a solid shape.
    freeform: { kind: 'obstacle', label: 'Freehand', defaults: () => ({ pts: [[-30, 0], [30, 0]], closed: false, fill: 'filled', thickness: 3 }) },
    // Curve arrays: N point sources or receivers spread evenly along a drawn
    // curve (the curve fields are those of paths, see paths.js), pivot at the
    // curve's start. Sources can be steered with per-element delays.
    curvesrc: {
      kind: 'source', label: 'Sources on a curve',
      defaults: () => ({ ...SOURCE_DEFAULTS, ...CURVE_DEFAULTS(), elements: 8, phasing: 'none', steer: 0 }),
    },
    curverx: {
      kind: 'receiver', label: 'Receivers on a curve',
      defaults: () => ({ ...CURVE_DEFAULTS(), elements: 16, display: 'stacked' }),
    },
    // Doppler Zone: a drawn curve (see paths.js) that can carry a moving point
    // source or receiver. Its kind follows what it carries: 'source',
    // 'receiver', or 'path' when it carries nothing.
    path: {
      kind: 'path', label: 'Path',
      defaults: () => ({
        ...SOURCE_DEFAULTS, shape: 'line', pts: [[-50, 0], [50, 0]], r: 40, anchors: [], closed: false,
        carries: 'none', motion: 'constant', speed: 100, accel: 50, replay: 'sweep', direction: 'forward',
        ...CARRIED_OBSTACLE,
      }),
    },
  };

  /** The kind a path has for what it carries. */
  const pathKind = (o) => ({ source: 'source', receiver: 'receiver', obstacle: 'obstacle' }[o.carries] || 'path');

  /** Types drawn as curves (their geometry lives in paths.js). */
  const isCurve = (o) => o.type === 'path' || o.type === 'curvesrc' || o.type === 'curverx';
  /** Receivers with one waveform channel per element. */
  const isRxArray = (o) => o.type === 'rxarray' || o.type === 'curverx';

  /**
   * Bring a path's kind (and colour) in line with what it carries. A path
   * that starts carrying something takes the next colour of that kind.
   */
  function syncPathKind(o) {
    if (o.type !== 'path') return;
    const kind = pathKind(o);
    if (kind === o.kind) return;
    o.kind = kind;
    if (kind === 'path' || kind === 'obstacle') { delete o.color; return; }
    counters[kind] = (counters[kind] || 0) + 1; // colour from the S / R sequence
    o.colorIndex = counters[kind] - 1;
    o.color = paletteColor(o);
  }

  // Name counters: sources and receivers share one each (S1, S2… / R1, R2…),
  // obstacles count per shape (Line 1, Box 1…).
  const counters = {};
  let nextId = 1;

  // Current tank size (cells). Full-span line sources and inspector limits depend on it.
  const tank = { W: K.W, H: K.H };
  function setTank(W, H) { tank.W = W; tank.H = H; }

  /** World positions of a receiver array's elements (first to last). */
  function elementPositions(o) {
    if (o.type === 'curverx') return RT.paths.elementPoints(o);
    const N = Math.max(1, Math.round(o.elements));
    const out = [];
    for (let k = 0; k < N; k++) out.push(toWorld(o, 0, N === 1 ? 0 : -o.length / 2 + (o.length * k) / (N - 1)));
    return out;
  }

  /** Effective length of a line source or array. */
  function spanLength(o) {
    return o.type === 'linesrc' && o.span === 'full' ? 2 * Math.hypot(tank.W, tank.H) : o.length;
  }
  // Paths count by type ("Path 1") whatever they carry.
  const counterKey = (o) => (o.kind === 'obstacle' || o.type === 'path' ? o.type : o.kind);
  const nextCount = (o) => (counters[counterKey(o)] = (counters[counterKey(o)] || 0) + 1);

  function resetCounters() {
    for (const k of Object.keys(counters)) delete counters[k];
  }

  /** Naming counters and the next id, for saving the page state. */
  function exportCounters() {
    return { counters: { ...counters }, nextId };
  }

  function importCounters(s, objects) {
    resetCounters();
    if (s && s.counters) for (const [k, v] of Object.entries(s.counters)) if (Number.isFinite(v)) counters[k] = v;
    const maxId = objects.reduce((m, o) => Math.max(m, o.id), 0);
    nextId = Math.max(nextId, maxId + 1, (s && s.nextId) || 0);
  }

  /** Rebuild a saved object: defaults first, so older saves gain new fields. */
  function restore(saved) {
    if (!saved || !TYPES[saved.type]) return null;
    const { type, x, y, ...rest } = saved;
    if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
    const keep = nextId;
    const savedIndex = rest.colorIndex;
    const o = create(type, x, y, { ...rest, kind: TYPES[type].kind });
    if (!Number.isFinite(o.id)) o.id = keep;
    o.kind = type === 'path' ? pathKind(o) : TYPES[type].kind;
    if (o.kind === 'source' || o.kind === 'receiver') {
      o.colorIndex = Number.isFinite(savedIndex) ? savedIndex : o.colorIndex || 0;
      o.color = paletteColor(o);
    }
    return o;
  }

  function assignName(o) {
    const k = nextCount(o);
    if ((o.kind === 'source' || o.kind === 'receiver') && o.type !== 'path') {
      o.name = (o.kind === 'source' ? 'S' : 'R') + k;
      o.colorIndex = k - 1;
      o.color = paletteColor(o);
    } else {
      o.name = TYPES[o.type].label + ' ' + k;
    }
  }

  function create(type, x, y, opts = {}) {
    const T = TYPES[type];
    if (!T) throw new Error('Unknown object type ' + type);
    const o = { id: nextId++, type, kind: T.kind, x, y, angle: 0, ...T.defaults() };
    assignName(o);
    if (T.kind === 'source' || type === 'path') {
      o.start = 0; // sim time the source was switched on (for its envelope)
    } else if (T.kind === 'obstacle') {
      o.material = 'reflective';
      o.n = 1.5;
      o.reflect = 50; // % of the wave's amplitude reflected (partly reflective material)
    }
    Object.assign(o, opts);
    if (opts.angleDeg !== undefined) { o.angle = RT.rad(opts.angleDeg); delete o.angleDeg; }
    // Each source owns its tone list (the defaults object is shared).
    if (T.kind === 'source' || type === 'path') o.tones = (o.tones || []).map((tn) => ({ ...tn }));
    // Curve data is per object, not shared with the defaults.
    if (o.pts) o.pts = o.pts.map((p) => p.slice());
    if (o.anchors) o.anchors = o.anchors.map((a) => ({ ...a }));
    if (type === 'path') {
      o.kind = 'path';
      syncPathKind(o);
    }
    return o;
  }

  function clone(o) {
    const c = JSON.parse(JSON.stringify(o));
    c.id = nextId++;
    assignName(c);
    return c;
  }

  // ---------------------------------------------------------------- signals

  /**
   * Drive signal of a source at sim time t (seconds). The carrier uses the
   * absolute time so equal-frequency sources stay mutually coherent; the
   * envelope uses the time since the source was switched on.
   */
  /** All tones of a source: the main one first, then the extra (FDM) tones. */
  function tonesOf(src) {
    const list = [{ freq: src.freq, amp: src.amp, phase: src.phase }];
    if (src.tones) for (const tn of src.tones) list.push(tn);
    return list;
  }

  /**
   * Drive signal of a source at sim time t (seconds): the sum of its tones,
   * or only tone `only` (0 = main) when given. Every tone shares one
   * envelope, so the per-tone parts add up to the whole.
   */
  // Manual pulses: the sim times at which each source was triggered. Kept
  // out of the object so they are never saved (the waves restart on load).
  const triggers = new WeakMap();
  /** Fire one manual pulse from `src` at sim time t. */
  function trigger(src, t) {
    const list = (triggers.get(src) || []).filter((x) => t - x < 30); // old ones are long silent
    list.push(t);
    triggers.set(src, list);
  }
  function clearTriggers(src) { triggers.delete(src); }
  const triggerTimes = (src) => triggers.get(src) || [];

  /** One Gaussian burst per tone at time tp into the pulse (tc: centre). */
  function burst(list, tp, tc, only) {
    let sum = 0;
    for (let i = 0; i < list.length; i++) {
      if (only >= 0 && i !== only) continue;
      const { freq, amp, phase } = list[i];
      if (!amp || !(freq > 0)) continue;
      const z = ((tp - tc) * freq) / 0.55;
      sum += amp * Math.exp(-z * z) * Math.sin(2 * Math.PI * freq * (tp - tc) + RT.rad(phase));
    }
    return sum;
  }

  function signal(src, t, only = -1) {
    const ts = t - src.start;
    if (ts < 0) return 0;
    const list = tonesOf(src);
    let fmin = Infinity;
    for (const tn of list) if (tn.freq > 0 && tn.freq < fmin) fmin = tn.freq;
    if (!Number.isFinite(fmin)) return 0;
    let sum = 0;
    if (src.wave === 'chirp') {
      if (only > 0) return 0;
      if (src.pulseMode !== 'manual') return chirp(src, ts);
      // Manual: one sweep per trigger, silent otherwise.
      const T = clamp(src.chirpLen, 0.05, 10);
      for (const t0 of triggerTimes(src)) sum += sweep(src, t - t0, T);
      return sum;
    }
    if (src.wave === 'pulse') {
      // A Gaussian burst per tone, all centred together; widths scale with 1/f.
      const tc = 1.5 / fmin;
      if (src.pulseMode === 'manual') {
        // One burst per trigger, from the moment it was sent; silent otherwise.
        // (t can be earlier than a trigger for delayed array elements.)
        for (const t0 of triggerTimes(src)) {
          const tp = t - t0;
          if (tp >= 0 && tp < 4 * tc) sum += burst(list, tp, tc, only);
        }
        return sum;
      }
      return burst(list, ts % Math.max(src.repeat, 0.05), tc, only);
    }
    // Continuous: ramp in over two periods of the lowest tone. The carrier
    // uses absolute time so equal-frequency sources stay mutually coherent.
    const r = Math.min(1, (ts * fmin) / 2);
    const env = r * r * (3 - 2 * r);
    for (let i = 0; i < list.length; i++) {
      if (only >= 0 && i !== only) continue;
      const { freq, amp, phase } = list[i];
      if (!amp || !(freq > 0)) continue;
      sum += amp * Math.sin(2 * Math.PI * freq * t + RT.rad(phase));
    }
    return env * sum;
  }

  /**
   * Linear chirp of the main tone: the frequency runs from freq to chirpTo
   * over chirpLen seconds, repeating every max(repeat, chirpLen) seconds.
   * Raised-cosine tapers at both ends (a quarter of the sweep, at most 1.5
   * periods of the lower frequency) keep the start and stop smooth.
   * Extra (FDM) tones are not used.
   */
  function chirp(src, ts) {
    const T = clamp(src.chirpLen, 0.05, 10);
    return sweep(src, ts % Math.max(src.repeat, T), T);
  }

  /** One sweep, tp seconds into it (0 outside 0..T). */
  function sweep(src, tp, T) {
    if (tp < 0 || tp > T || !src.amp) return 0;
    const f0 = src.freq, f1 = src.chirpTo;
    if (!(f0 > 0) || !(f1 > 0)) return 0;
    const ph = 2 * Math.PI * (f0 * tp + ((f1 - f0) * tp * tp) / (2 * T)) + RT.rad(src.phase);
    const ta = Math.min(0.25 * T, 1.5 / Math.min(f0, f1));
    const edge = Math.min(tp, T - tp);
    const env = edge >= ta ? 1 : 0.5 - 0.5 * Math.cos((Math.PI * edge) / ta);
    return src.amp * env * Math.sin(ph);
  }

  // --------------------------------------------------------------- geometry

  function toLocal(o, wx, wy) {
    const c = Math.cos(o.angle), s = Math.sin(o.angle);
    const dx = wx - o.x, dy = wy - o.y;
    return [dx * c + dy * s, -dx * s + dy * c];
  }

  function toWorld(o, lx, ly) {
    const c = Math.cos(o.angle), s = Math.sin(o.angle);
    return [o.x + lx * c - ly * s, o.y + lx * s + ly * c];
  }

  function lensGeom(o) {
    const a = o.aperture / 2;
    const t = Math.min(o.thickness, o.aperture - 1) / 2; // half thickness
    const R = (a * a + t * t) / (2 * t);
    return { R, d: R - t, a, t };
  }

  /** Depth of a parabola y^2 = 4 f x at half-aperture A/2. */
  function parabolaDepth(f, aperture) {
    return (aperture * aperture) / (16 * f);
  }

  /** Is local point on a parabolic shell x = y^2/(4f) (opening toward +x)? */
  function parabolaHit(lx, ly, f, aperture, th, pad) {
    if (Math.abs(ly) > aperture / 2 + pad) return false;
    const g = ly / (2 * f);
    const dist = Math.abs(lx - (ly * ly) / (4 * f)) / Math.sqrt(1 + g * g);
    return dist <= th / 2 + pad;
  }

  /** Point-in-shape test in the object's local frame, grown by `pad` cells. */
  function insideLocal(o, lx, ly, pad = 0) {
    switch (o.type) {
      case 'line': {
        const h = o.length / 2;
        const cx = clamp(lx, -h, h);
        return Math.hypot(lx - cx, ly) <= o.thickness / 2 + pad;
      }
      case 'parabola':
        return parabolaHit(lx, ly, o.focal, o.aperture, o.thickness, pad);
      case 'headlight':
        // Reflector shell; the object origin is the focus, the vertex sits at -f.
        return parabolaHit(lx + o.focal, ly, o.focal, o.aperture, o.thickness, pad);
      case 'box':
        return Math.abs(lx) <= o.w / 2 + pad && Math.abs(ly) <= o.h / 2 + pad;
      case 'circle':
        return lx * lx + ly * ly <= (o.r + pad) * (o.r + pad);
      case 'lens': {
        const { R, d } = lensGeom(o);
        const r2 = (R + pad) * (R + pad);
        return (lx - d) * (lx - d) + ly * ly <= r2 && (lx + d) * (lx + d) + ly * ly <= r2;
      }
      case 'freeform':
        if (o.closed && o.fill === 'filled' && insidePoly(lx, ly, o.pts)) return true;
        return strokeDistance(o, lx, ly) <= o.thickness / 2 + pad;
      default:
        return false;
    }
  }

  /** Even-odd point-in-polygon test. */
  function insidePoly(x, y, pts) {
    let inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i], [xj, yj] = pts[j];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }

  /** Segments of a freehand stroke (closed strokes include the closing one). */
  function strokeSegments(o) {
    const P = o.pts, out = [];
    for (let k = 1; k < P.length; k++) out.push([P[k - 1], P[k]]);
    if (o.closed && P.length > 2) out.push([P[P.length - 1], P[0]]);
    return out;
  }

  /** Distance from a local point to a freehand stroke. */
  function strokeDistance(o, lx, ly) {
    let best = Infinity;
    for (const [a, b] of strokeSegments(o)) {
      const ex = b[0] - a[0], ey = b[1] - a[1], l2 = ex * ex + ey * ey;
      const t = l2 > 0 ? clamp(((lx - a[0]) * ex + (ly - a[1]) * ey) / l2, 0, 1) : 0;
      best = Math.min(best, Math.hypot(lx - a[0] - ex * t, ly - a[1] - ey * t));
    }
    return best;
  }

  function boundRadius(o) {
    switch (o.type) {
      case 'line': return o.length / 2 + o.thickness;
      case 'parabola': return Math.hypot(parabolaDepth(o.focal, o.aperture), o.aperture / 2) + o.thickness;
      case 'headlight': return Math.hypot(o.focal + parabolaDepth(o.focal, o.aperture), o.aperture / 2) + o.thickness;
      case 'box': return Math.hypot(o.w, o.h) / 2;
      case 'circle': return o.r;
      case 'lens': return Math.hypot(o.aperture, o.thickness) / 2;
      case 'array': return o.length / 2;
      case 'linesrc': return spanLength(o) / 2;
      case 'rxarray': return o.length / 2;
      case 'laser': return Math.hypot(LASER_BODY, o.width);
      case 'path': case 'curvesrc': case 'curverx': return RT.paths.boundRadius(o);
      case 'freeform': return o.pts.reduce((m, p) => Math.max(m, Math.hypot(p[0], p[1])), 4) + o.thickness;
      default: return 4;
    }
  }

  // ---------------------------------------------------------- rasterisation

  /**
   * Total p-only damping (summed across a thin layer, per step) that makes
   * it reflect a fraction R of the wave's amplitude. A thin resistive shunt
   * reflects R = s / (1 + s) in the continuum (with c dt / dx = 0.5);
   * SHEET_CAL corrects for the grid (measured, see the design process).
   */
  const SHEET_CAL = 1;
  function sheetSigma(R) {
    R = clamp(R, 0, 0.995);
    return (SHEET_CAL * R) / (1 - R);
  }

  /** Walls (thin shapes) let what they do not reflect pass through; solids absorb it. */
  const isThin = (o) => o.type === 'line' || o.type === 'parabola' || (o.type === 'freeform' && !(o.closed && o.fill === 'filled'));

  /**
   * Is the cell centre at local (lx, ly) on the one-cell sheet along a thin
   * shape's centre line? The sheet is as wide as one cell measured along the
   * world axes (|nx| + |ny| of the curve normal), so it never has gaps that
   * a wave could slip through diagonally. Returns that width in cells
   * (1 to 1.41), or 0 off the sheet: dividing the damping by it keeps the
   * damping summed across the sheet the same at every angle.
   */
  function sheetHit(o, lx, ly) {
    // Signed distance to the centre curve and the curve normal (local frame).
    let d, nx, ny;
    if (o.type === 'line') {
      const h = o.length / 2;
      if (Math.abs(lx) > h + 0.5) return 0;
      d = ly; nx = 0; ny = 1;
    } else if (o.type === 'parabola') {
      if (Math.abs(ly) > o.aperture / 2 + 0.5) return 0;
      const g = ly / (2 * o.focal), q = Math.sqrt(1 + g * g);
      d = (lx - (ly * ly) / (4 * o.focal)) / q; nx = 1 / q; ny = -g / q;
    } else {
      // freeform: nearest segment of the stroke
      let best = Infinity;
      for (const [a, b] of strokeSegments(o)) {
        const ax = a[0], ay = a[1], ex = b[0] - ax, ey = b[1] - ay, l2 = ex * ex + ey * ey;
        const t = l2 > 0 ? clamp(((lx - ax) * ex + (ly - ay) * ey) / l2, 0, 1) : 0;
        const qx = lx - ax - ex * t, qy = ly - ay - ey * t, dd = Math.hypot(qx, qy);
        if (dd < best) { best = dd; const l = Math.sqrt(l2) || 1; nx = -ey / l; ny = ex / l; }
      }
      d = best;
    }
    const c = Math.cos(o.angle), sn = Math.sin(o.angle);
    const wx = nx * c - ny * sn, wy = nx * sn + ny * c;
    const width = Math.abs(wx) + Math.abs(wy);
    return Math.abs(d) <= 0.5 * width + 1e-6 ? width : 0;
  }

  /**
   * The cells an obstacle covers at its current pose and what goes in them:
   * { cells, mat, c2, absorb, pdamp, opaque } as parallel arrays. `moving`
   * builds an opaque obstacle's absorber as an unblurred ramp (static opaque
   * obstacles are blurred by the solver instead).
   */
  function obstacleCells(sim, o, moving = false) {
    const { W, H } = sim;
    const material = o.type === 'headlight' ? 'reflective' : o.material;
    const mid = MATERIALS[material].id;
    const c2n = K.C2 / (clamp(o.n, K.N_MIN, K.N_MAX) ** 2);
    const br = boundRadius(o) + 2;
    const x0 = Math.max(1, Math.floor(o.x - br)), x1 = Math.min(W - 2, Math.ceil(o.x + br));
    const y0 = Math.max(1, Math.floor(o.y - br)), y1 = Math.min(H - 2, Math.ceil(o.y + br));
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
    if (bw <= 0 || bh <= 0) return { cells: [], mat: [], c2: [], absorb: [], pdamp: [], opaque: [] };
    const mask = new Uint8Array(bw * bh);
    const list = [];
    const widths = [];
    // A partly reflective wall is a one-cell sheet along its centre line
    // (the drawn thickness is only for show): a true thin screen.
    const sheet = material === 'partial' && isThin(o);
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const [lx, ly] = toLocal(o, x, y);
        const sw = sheet ? sheetHit(o, lx, ly) : 1;
        if (!sw || (!sheet && !insideLocal(o, lx, ly))) continue;
        widths.push(sw);
        const j = (y - y0) * bw + (x - x0);
        mask[j] = 1;
        list.push(j);
      }
    }
    // Depth below the surface (1 = touches water), for skins and absorber ramps.
    let depth = null;
    const needDepth = (material === 'partial' && !isThin(o)) || (material === 'opaque' && moving);
    if (needDepth) {
      depth = new Uint8Array(bw * bh);
      let front = [];
      for (const j of list) {
        const x = j % bw, y = (j - x) / bw;
        const out = (xx, yy) => xx < 0 || yy < 0 || xx >= bw || yy >= bh || !mask[yy * bw + xx];
        if (out(x - 1, y) || out(x + 1, y) || out(x, y - 1) || out(x, y + 1)) { depth[j] = 1; front.push(j); }
      }
      for (let d = 2; d <= 8 && front.length; d++) {
        const next = [];
        for (const j of front) {
          const x = j % bw;
          for (const n of [x > 0 ? j - 1 : -1, x < bw - 1 ? j + 1 : -1, j - bw, j + bw]) {
            if (n >= 0 && n < mask.length && mask[n] && !depth[n]) { depth[n] = d; next.push(n); }
          }
        }
        front = next;
      }
      for (const j of list) if (!depth[j]) depth[j] = 9;
    }
    const R = clamp((o.reflect ?? 50) / 100, 0, 0.995);
    const thinPd = sheet ? sheetSigma(R) : 0;
    const ramp = (t) => { t = clamp(t, 0, 1); return t * t; };
    const out = { cells: new Int32Array(list.length), mat: new Uint8Array(list.length), c2: new Float32Array(list.length), absorb: new Float32Array(list.length), pdamp: new Float32Array(list.length), opaque: new Float32Array(list.length) };
    list.forEach((j, k) => {
      const x = x0 + (j % bw), y = y0 + Math.floor(j / bw);
      out.cells[k] = y * W + x;
      out.mat[k] = mid;
      out.c2[k] = mid === 3 ? c2n : K.C2;
      if (material === 'opaque') {
        if (moving) out.absorb[k] = K.OPAQUE_DAMP * ramp(depth[j] / 3);
        else out.opaque[k] = K.OPAQUE_DAMP;
      } else if (material === 'partial') {
        if (sheet) out.pdamp[k] = thinPd / widths[k]; // 0 % reflectivity: plain water
        else if (depth[j] === 1) out.pdamp[k] = sheetSigma(R);
        else out.absorb[k] = K.OPAQUE_DAMP * ramp((depth[j] - 1) / 4);
      }
    });
    return out;
  }

  /** Rebuild the simulation media from the obstacles (and headlight reflectors). */
  function rasterize(sim, objects) {
    sim.resetMedium();
    const { wall, mat, c2, opaque, absorb, pdamp } = sim;
    for (const o of objects) {
      if (o.kind !== 'obstacle' && o.type !== 'headlight') continue;
      const st = obstacleCells(sim, o);
      for (let k = 0; k < st.cells.length; k++) {
        const i = st.cells[k];
        // Later objects override earlier ones.
        mat[i] = st.mat[k];
        wall[i] = st.mat[k] === 1 ? 1 : 0;
        c2[i] = st.c2[k];
        opaque[i] = st.opaque[k];
        absorb[i] = st.absorb[k];
        pdamp[i] = st.pdamp[k];
      }
    }
    sim.finalizeMedium();
  }

  // ---------------------------------------------------------------- emitters

  /** A small Gaussian blob of driven cells centred on (px, py). */
  function blob(sim, px, py) {
    const { W, H } = sim;
    const cells = [], w = [];
    const sigma = 1.0;
    let sum = 0;
    for (let y = Math.floor(py) - 2; y <= Math.ceil(py) + 2; y++) {
      for (let x = Math.floor(px) - 2; x <= Math.ceil(px) + 2; x++) {
        if (x < 1 || y < 1 || x > W - 2 || y > H - 2) continue;
        const r2 = (x - px) ** 2 + (y - py) ** 2;
        if (r2 > 6.25) continue;
        const v = Math.exp(-r2 / (2 * sigma * sigma));
        cells.push(y * W + x);
        w.push(v);
        sum += v;
      }
    }
    return { cells: Int32Array.from(cells), w: Float32Array.from(w, (v) => v / (sum || 1)) };
  }

  /** Forcing gain so a unit-amplitude point source gives a field of order 1 nearby. */
  const POINT_GAIN = 1.5;

  /**
   * Line-source drive per unit length at 15 Hz with the default wave speed
   * (1/40 of a cycle per step). A line forcing's plane-wave response falls
   * as 1/(cycles per step), so lineGain() scales the drive by f·DT relative
   * to that to keep the radiated amplitude roughly independent of frequency
   * and wave speed (~0.8 per unit amp).
   */
  const LINE_GAIN = 0.06;
  const lineGain = (freq) => LINE_GAIN * ((freq * K.DT) / (15 / 600));

  /**
   * A continuous strip of driven cells along the local y axis at local
   * x = off: Gaussian across the strip, with soft ends (unless it spans the
   * tank) to limit edge diffraction.
   */
  function strip(sim, o, off, L) {
    const { W, H } = sim;
    const cells = [], w = [];
    const half = L / 2;
    const taper = o.span === 'full' ? 0 : Math.min(12, L / 4);
    const br = half + Math.abs(off) + 4;
    const x0 = Math.max(1, Math.floor(o.x - br)), x1 = Math.min(W - 2, Math.ceil(o.x + br));
    const y0 = Math.max(1, Math.floor(o.y - br)), y1 = Math.min(H - 2, Math.ceil(o.y + br));
    const norm = 1 / Math.sqrt(2 * Math.PI);
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const [lx, ly] = toLocal(o, x, y);
        const dx = lx - off;
        if (dx < -3 || dx > 3 || Math.abs(ly) > half) continue;
        let v = Math.exp(-0.5 * dx * dx) * norm;
        if (taper > 0) {
          const t = Math.min(1, (half - Math.abs(ly)) / taper);
          v *= Math.sin((t * Math.PI) / 2) ** 2;
        }
        if (v < 1e-4) continue;
        cells.push(y * W + x);
        w.push(v);
      }
    }
    return { cells: Int32Array.from(cells), w: Float32Array.from(w) };
  }

  /** Length of a laser's drawn housing behind its emitting face (mm). */
  const LASER_BODY = 26;

  /**
   * A laser's emitter rows: the aperture split into 1-cell rows along local
   * y at local x = off, each Gaussian across the strip and weighted by the
   * beam profile exp(-(y/w0)²). Rows are separate so a focused beam can
   * delay each one. Returns [{ ly, cells, w }].
   */
  function beamRows(sim, o, off) {
    const { W, H } = sim;
    const w0 = o.width / 2;
    const half = 2 * w0; // amplitude has fallen to e^-4 here
    const rows = new Map();
    const br = Math.hypot(half, Math.abs(off) + 4);
    const x0 = Math.max(1, Math.floor(o.x - br)), x1 = Math.min(W - 2, Math.ceil(o.x + br));
    const y0 = Math.max(1, Math.floor(o.y - br)), y1 = Math.min(H - 2, Math.ceil(o.y + br));
    const norm = 1 / Math.sqrt(2 * Math.PI);
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const [lx, ly] = toLocal(o, x, y);
        const dx = lx - off;
        if (dx < -3 || dx > 3 || Math.abs(ly) > half) continue;
        const v = Math.exp(-0.5 * dx * dx) * norm * Math.exp(-(ly * ly) / (w0 * w0));
        if (v < 1e-4) continue;
        const k = Math.round(ly);
        if (!rows.has(k)) rows.set(k, { ly: k, cells: [], w: [] });
        const r = rows.get(k);
        r.cells.push(y * W + x);
        r.w.push(v);
      }
    }
    return [...rows.values()].map((r) => ({ ly: r.ly, cells: Int32Array.from(r.cells), w: Float32Array.from(r.w) }));
  }

  /** Merge emitter rows into one element's cells and weights. */
  function mergeRows(rows) {
    const n = rows.reduce((a, r) => a + r.cells.length, 0);
    const cells = new Int32Array(n), w = new Float32Array(n);
    let k = 0;
    for (const r of rows) { cells.set(r.cells, k); w.set(r.w, k); k += r.cells.length; }
    return { cells, w };
  }

  function buildElements(sim, objects) {
    const els = [];
    for (const o of objects) {
      if (o.kind !== 'source') continue;
      if (o.type === 'point' || o.type === 'headlight') {
        els.push({ ...blob(sim, o.x, o.y), src: o, delay: 0, gain: POINT_GAIN });
      } else if (o.type === 'array') {
        const N = Math.max(1, Math.round(o.elements));
        const spacing = N > 1 ? o.length / (N - 1) : o.length;
        // Dense arrays behave as a continuous line: scale per-element drive
        // with spacing so the radiated plane wave does not grow with N.
        const gain = POINT_GAIN * Math.min(1, spacing / 12);
        const sinS = Math.sin(RT.rad(o.steer));
        const ys = [];
        for (let k = 0; k < N; k++) ys.push(N === 1 ? 0 : -o.length / 2 + spacing * k);
        // Steering is a linear time delay across the aperture (works for pulses too).
        const delays = ys.map((ly) => (ly * sinS) / K.C_CELLS);
        const dmin = Math.min(...delays);
        ys.forEach((ly, k) => {
          const [wx, wy] = toWorld(o, 0, ly);
          els.push({ ...blob(sim, wx, wy), src: o, delay: delays[k] - dmin, gain });
        });
      } else if (o.type === 'linesrc') {
        // Each tone gets its own strips: the drive is scaled by its own
        // frequency, and a one-sided line needs a quarter-wave spacing per
        // tone (one spacing would cancel the forward wave at twice its frequency).
        const L = spanLength(o);
        const front = strip(sim, o, 0, L);
        tonesOf(o).forEach((tn, i) => {
          if (!tn.amp || !(tn.freq > 0)) return;
          const g = lineGain(tn.freq);
          if (o.emit === 'both') {
            els.push({ ...front, src: o, delay: 0, gain: g * 1.7, tone: i });
          } else {
            // One-sided plane wave: a second strip a quarter wavelength behind,
            // driven inverted and delayed by its travel time. Toward -x the two
            // arrive in antiphase and cancel; toward +x they add.
            const d = K.C_CELLS / tn.freq / 4;
            els.push({ ...front, src: o, delay: 0, gain: g, tone: i });
            els.push({ ...strip(sim, o, -d, L), src: o, delay: d / K.C_CELLS, gain: -g, tone: i });
          }
        });
      } else if (o.type === 'curvesrc') {
        // One point source per element along the curve. Steering delays each
        // element by its distance along the steering direction divided by
        // the wave speed (elements further along fire later), so all of their
        // wavefronts line up travelling that way.
        const pts = RT.paths.elementPoints(o);
        let delays = pts.map(() => 0);
        if (o.phasing === 'steer') {
          const a = o.angle + RT.rad(o.steer), ux = Math.cos(a), uy = Math.sin(a);
          delays = pts.map(([x, y]) => ((x - o.x) * ux + (y - o.y) * uy) / K.C_CELLS);
          const dmin = Math.min(...delays);
          delays = delays.map((d) => d - dmin);
        }
        pts.forEach(([x, y], k) => els.push({ ...blob(sim, x, y), src: o, delay: delays[k], gain: POINT_GAIN }));
      } else if (o.type === 'path') {
        // A moving point source: one blob, moved to the carrier's position
        // before every step by RT.paths.advanceAll().
        const [px, py] = RT.paths.pos(o);
        els.push({ ...blob(sim, px, py), src: o, delay: 0, gain: POINT_GAIN, mover: o });
      } else if (o.type === 'laser') {
        // A one-sided line source (front strip plus an inverted strip a
        // quarter wave behind, per tone) with a Gaussian profile. Focusing
        // delays each row so all of them arrive at the focus together.
        const F = o.focusDist;
        const focused = o.focus === 'focused';
        const front = beamRows(sim, o, 0);
        const reach = (ly) => Math.hypot(F, ly);
        const far = Math.max(0, ...front.map((r) => reach(r.ly)));
        const lag = (ly) => (focused ? (far - reach(ly)) / K.C_CELLS : 0);
        tonesOf(o).forEach((tn, i) => {
          if (!tn.amp || !(tn.freq > 0)) return;
          const g = lineGain(tn.freq);
          const d = K.C_CELLS / tn.freq / 4;
          const back = beamRows(sim, o, -d);
          if (!focused) {
            els.push({ ...mergeRows(front), src: o, delay: 0, gain: g, tone: i });
            els.push({ ...mergeRows(back), src: o, delay: d / K.C_CELLS, gain: -g, tone: i });
            return;
          }
          for (const r of front) els.push({ cells: r.cells, w: r.w, src: o, delay: lag(r.ly), gain: g, tone: i });
          for (const r of back) els.push({ cells: r.cells, w: r.w, src: o, delay: lag(r.ly) + d / K.C_CELLS, gain: -g, tone: i });
        });
      }
    }
    sim.elements = els;
  }

  // ------------------------------------------------------------- interaction

  /**
   * Drag handles for the selected object, in local coordinates. Each one's
   * apply(o, lx, ly, wx, wy) updates the object from the pointer position.
   */
  function handles(o) {
    if (isCurve(o)) return RT.paths.handles(o);
    const out = [];
    const rotateAt = (lx, ly = 0, offset = 0) =>
      out.push({
        lx, ly, rotate: true,
        apply: (o, _lx, _ly, wx, wy) => {
          const a = Math.atan2(wy - o.y, wx - o.x) - offset;
          o.angle = Math.atan2(Math.sin(a), Math.cos(a)); // keep within ±180°
        },
      });
    switch (o.type) {
      case 'line':
        for (const sgn of [1, -1]) {
          out.push({
            lx: (sgn * o.length) / 2, ly: 0,
            apply: (o, lx, ly, wx, wy) => {
              o.length = clamp(2 * Math.hypot(wx - o.x, wy - o.y), 4, 2000);
              o.angle = Math.atan2(wy - o.y, wx - o.x) + (sgn < 0 ? Math.PI : 0);
            },
          });
        }
        break;
      case 'linesrc':
        if (o.span === 'full') { rotateAt(22); break; }
      // falls through: a custom-length line source edits like an array
      case 'rxarray':
      case 'array':
        for (const sgn of [1, -1]) {
          out.push({
            lx: 0, ly: (sgn * o.length) / 2,
            apply: (o, lx, ly, wx, wy) => {
              o.length = clamp(2 * Math.hypot(wx - o.x, wy - o.y), 2, 2000);
              o.angle = Math.atan2(wy - o.y, wx - o.x) - (sgn > 0 ? Math.PI / 2 : -Math.PI / 2);
            },
          });
        }
        rotateAt(22);
        break;
      case 'box':
        out.push({
          lx: o.w / 2, ly: o.h / 2,
          apply: (o, lx, ly) => { o.w = clamp(2 * Math.abs(lx), 4, 2000); o.h = clamp(2 * Math.abs(ly), 4, 2000); },
        });
        rotateAt(o.w / 2 + 20);
        break;
      case 'circle':
        out.push({ lx: o.r, ly: 0, apply: (o, lx, ly) => { o.r = clamp(Math.hypot(lx, ly), 3, 1000); } });
        break;
      case 'freeform':
        rotateAt(boundRadius(o) - o.thickness + 18);
        break;
      case 'lens':
        out.push({
          lx: 0, ly: o.aperture / 2,
          apply: (o, lx, ly) => {
            o.aperture = clamp(2 * Math.abs(ly), 10, 1000);
            o.thickness = Math.min(o.thickness, o.aperture - 1);
          },
        });
        out.push({ lx: o.thickness / 2, ly: 0, apply: (o, lx) => { o.thickness = clamp(2 * Math.abs(lx), 2, o.aperture - 1); } });
        rotateAt(o.thickness / 2 + 20);
        break;
      case 'parabola': {
        const depth = parabolaDepth(o.focal, o.aperture);
        out.push({ lx: depth, ly: o.aperture / 2, apply: (o, lx, ly) => { o.aperture = clamp(2 * Math.abs(ly), 6, 1000); } });
        out.push({ lx: o.focal, ly: 0, focus: true, apply: (o, lx) => { o.focal = clamp(lx, 3, 500); } });
        rotateAt(Math.max(depth, o.focal) + 22);
        break;
      }
      case 'laser':
        for (const sgn of [1, -1]) {
          out.push({ lx: 0, ly: (sgn * o.width) / 2, apply: (o, lx, ly) => { o.width = clamp(2 * Math.abs(ly), 6, 0.8 * Math.max(tank.W, tank.H)); } });
        }
        if (o.focus === 'focused') out.push({ lx: o.focusDist, ly: 0, focus: true, apply: (o, lx) => { o.focusDist = clamp(lx, 10, 1.5 * Math.max(tank.W, tank.H)); } });
        rotateAt(-LASER_BODY - 18, 0, Math.PI);
        break;
      case 'headlight': {
        const depth = parabolaDepth(o.focal, o.aperture);
        out.push({ lx: depth - o.focal, ly: o.aperture / 2, apply: (o, lx, ly) => { o.aperture = clamp(2 * Math.abs(ly), 10, 600); } });
        out.push({ lx: -o.focal, ly: 0, apply: (o, lx) => { o.focal = clamp(-lx, 3, 200); } });
        rotateAt(Math.max(depth - o.focal, 0) + 24);
        break;
      }
      default:
        break;
    }
    return out;
  }

  /** Does the world point (wx, wy) hit the object, with a tolerance in cells? */
  function hit(o, wx, wy, tol) {
    if (o.type === 'point' || o.type === 'receiver') return Math.hypot(wx - o.x, wy - o.y) <= Math.max(tol, 4);
    if (o.type === 'path') {
      const [cx, cy] = RT.paths.pos(o);
      return RT.paths.distanceTo(o, wx, wy) <= tol + 2 || (o.carries !== 'none' && Math.hypot(wx - cx, wy - cy) <= Math.max(tol, 6));
    }
    if (o.type === 'curvesrc' || o.type === 'curverx') return RT.paths.distanceTo(o, wx, wy) <= tol + 3;
    const [lx, ly] = toLocal(o, wx, wy);
    if (o.type === 'array' || o.type === 'linesrc' || o.type === 'rxarray') {
      const half = spanLength(o) / 2;
      const cy = clamp(ly, -half, half);
      return Math.hypot(lx, ly - cy) <= tol + 2;
    }
    if (o.type === 'headlight') return Math.hypot(lx, ly) <= tol + 4 || insideLocal(o, lx, ly, tol);
    if (o.type === 'laser') return lx >= -LASER_BODY - tol && lx <= tol + 3 && Math.abs(ly) <= laserHalfHeight(o) + tol;
    return insideLocal(o, lx, ly, tol);
  }

  /** Half-height of a laser's drawn housing. */
  function laserHalfHeight(o) {
    return Math.max(6, o.width / 2 + 3);
  }

  /** Field schema for the inspector. Size limits scale with the tank. */
  function schema(o) {
    const f = [];
    const D = Math.max(tank.W, tank.H);
    const big = Math.round(1.5 * D);
    if (o.type === 'path') {
      f.push({ key: 'carries', label: 'Carries', options: [['none', 'Nothing (path only)'], ['source', 'Point source (Tx)'], ['receiver', 'Point receiver (Rx)'], ['obstacle', 'Obstacle (moving)']] });
    }
    if (o.type === 'curvesrc' || o.type === 'curverx') {
      f.push({ key: 'elements', label: o.type === 'curvesrc' ? 'Sources' : 'Receivers', min: 1, max: o.type === 'curvesrc' ? 64 : 64, step: 1 });
    }
    if (o.kind === 'source') {
      f.push({ key: 'freq', label: 'Frequency', unit: 'Hz', min: 3, max: K.FREQ_MAX, step: 0.5 });
      f.push({ key: 'amp', label: 'Amplitude', min: 0, max: 3, step: 0.05 });
      f.push({ key: 'phase', label: 'Phase', unit: '°', min: -180, max: 180, step: 5 });
      f.push({ key: 'wave', label: 'Waveform', options: [['sine', 'Continuous sine'], ['pulse', 'Pulse'], ['chirp', 'Chirp (sweep)']] });
      f.push({ key: 'chirpTo', label: 'Sweep to', unit: 'Hz', min: 3, max: K.FREQ_MAX, step: 0.5, showIf: (o) => o.wave === 'chirp' });
      f.push({ key: 'chirpLen', label: 'Sweep time', unit: 's', min: 0.05, max: 5, step: 0.05, showIf: (o) => o.wave === 'chirp' });
      // Pulses and chirps repeat on their own or wait for a trigger. (A
      // waveform change rebuilds the panel, so the labels can follow it.)
      const bursty = (q) => q.wave === 'pulse' || q.wave === 'chirp';
      const chirpy = o.wave === 'chirp';
      f.push({ key: 'pulseMode', label: chirpy ? 'Sweeps' : 'Pulses', options: [['auto', 'Automatic (repeat)'], ['manual', 'Manual (trigger)']], showIf: bursty });
      f.push({ key: 'repeat', label: 'Repeat every', unit: 's', min: 0.1, max: 6, step: 0.05, showIf: (q) => bursty(q) && q.pulseMode !== 'manual' });
      // Action button (action: true): the app's sendPulse(o).
      f.push({ key: 'sendPulse', label: chirpy ? 'Send chirp' : 'Send pulse', action: true, showIf: (q) => bursty(q) && q.pulseMode === 'manual' });
    }
    if (o.type === 'linesrc') {
      f.push({ key: 'emit', label: 'Emits', options: [['forward', 'One side (plane wave)'], ['both', 'Both sides']] });
      f.push({ key: 'span', label: 'Span', options: [['custom', 'Custom length'], ['full', 'Whole tank']] });
      f.push({ key: 'length', label: 'Length', unit: 'mm', min: 4, max: big, step: 1, showIf: (o) => o.span !== 'full' });
    }
    if (o.type === 'rxarray') {
      f.push({ key: 'length', label: 'Length', unit: 'mm', min: 4, max: big, step: 1 });
      f.push({ key: 'elements', label: 'Elements', min: 2, max: 64, step: 1 });
    }
    if (isRxArray(o)) {
      f.push({ key: 'display', label: 'Waveforms', options: [['stacked', 'Stacked traces'], ['image', 'Image (element × time)']] });
    }
    if (o.type === 'curvesrc') {
      f.push({ key: 'phasing', label: 'Phasing', options: [['none', 'All in step'], ['steer', 'Steer the beam']] });
      f.push({ key: 'steer', label: 'Steer to', unit: '°', min: -180, max: 180, step: 1, showIf: (o) => o.phasing === 'steer' });
    }
    if (isCurve(o) && o.shape === 'circle' && o.type !== 'path') f.push({ key: 'r', label: 'Radius', unit: 'mm', min: 3, max: Math.round(D / 2), step: 1 });
    if (o.type === 'array') {
      f.push({ key: 'length', label: 'Length', unit: 'mm', min: 2, max: big, step: 1 });
      f.push({ key: 'elements', label: 'Elements', min: 1, max: 150, step: 1 });
      f.push({ key: 'steer', label: 'Steering', unit: '°', min: -70, max: 70, step: 1 });
    }
    if (o.type === 'laser') {
      f.push({ key: 'width', label: 'Beam width', unit: 'mm', min: 6, max: Math.round(0.8 * D), step: 1 });
      f.push({ key: 'focus', label: 'Beam', options: [['collimated', 'Collimated'], ['focused', 'Focused']] });
      f.push({ key: 'focusDist', label: 'Focus at', unit: 'mm', min: 10, max: big, step: 1, showIf: (o) => o.focus === 'focused' });
    }
    if (o.type === 'headlight') {
      f.push({ key: 'focal', label: 'Focal length', unit: 'mm', min: 3, max: 60, step: 1 });
      f.push({ key: 'aperture', label: 'Aperture', unit: 'mm', min: 10, max: Math.round(0.8 * D), step: 1 });
    }
    if (o.type === 'path') {
      const moving = (o) => o.carries !== 'none';
      f.push({ key: 'motion', label: 'Velocity', options: [['constant', 'Constant velocity'], ['accel', 'Acceleration']], showIf: moving });
      f.push({ key: 'speed', label: 'Speed', unit: 'mm/s', min: 0, max: RT.paths.VMAX, step: 1, showIf: moving });
      f.push({ key: 'accel', label: 'Acceleration', unit: 'mm/s²', min: -1000, max: 1000, step: 5, showIf: (o) => moving(o) && o.motion === 'accel' });
      f.push({ key: 'replay', label: 'Replay', options: [['sweep', 'Sweep (restart at start)'], ['oscillate', 'Oscillate (back and forth)']], showIf: moving });
      f.push({ key: 'direction', label: 'Direction', options: [['forward', 'Forward'], ['reverse', 'Reverse']], showIf: moving });
      if (o.shape === 'circle') f.push({ key: 'r', label: 'Radius', unit: 'mm', min: 3, max: Math.round(D / 2), step: 1 });
      if (o.carries === 'obstacle') {
        const sh = (v) => (o) => o.obShape === v;
        f.push({ key: 'obShape', label: 'Obstacle', options: [['line', 'Line (across the path)'], ['box', 'Box'], ['circle', 'Circle']] });
        f.push({ key: 'obLen', label: 'Length', unit: 'mm', min: 4, max: Math.round(D / 2), step: 1, showIf: sh('line') });
        f.push({ key: 'obThick', label: 'Thickness', unit: 'mm', min: 2, max: 30, step: 1, showIf: sh('line') });
        f.push({ key: 'obW', label: 'Length', unit: 'mm', min: 4, max: Math.round(D / 2), step: 1, showIf: sh('box') });
        f.push({ key: 'obH', label: 'Width', unit: 'mm', min: 4, max: Math.round(D / 2), step: 1, showIf: sh('box') });
        f.push({ key: 'obR', label: 'Radius', unit: 'mm', min: 3, max: Math.round(D / 4), step: 1, showIf: sh('circle') });
      }
    }
    if (o.kind === 'obstacle') {
      f.push({ key: 'material', label: 'Material', options: Object.entries(MATERIALS).map(([k, v]) => [k, v.label]) });
      f.push({ key: 'n', label: 'Refr. index', min: K.N_MIN, max: K.N_MAX, step: 0.05, showIf: (o) => o.material === 'refractive' });
      f.push({ key: 'reflect', label: 'Reflectivity', unit: '%', min: 0, max: 99, step: 1, showIf: (o) => o.material === 'partial' });
    }
    switch (o.type) {
      case 'line':
        f.push({ key: 'length', label: 'Length', unit: 'mm', min: 4, max: big, step: 1 });
        f.push({ key: 'thickness', label: 'Thickness', unit: 'mm', min: 2, max: 30, step: 1 });
        break;
      case 'parabola':
        f.push({ key: 'focal', label: 'Focal length', unit: 'mm', min: 3, max: Math.round(D / 2), step: 1 });
        f.push({ key: 'aperture', label: 'Aperture', unit: 'mm', min: 6, max: big, step: 1 });
        f.push({ key: 'thickness', label: 'Thickness', unit: 'mm', min: 2, max: 20, step: 1 });
        break;
      case 'box':
        f.push({ key: 'w', label: 'Width', unit: 'mm', min: 4, max: big, step: 1 });
        f.push({ key: 'h', label: 'Height', unit: 'mm', min: 4, max: big, step: 1 });
        break;
      case 'circle':
        f.push({ key: 'r', label: 'Radius', unit: 'mm', min: 3, max: Math.round(D / 2), step: 1 });
        break;
      case 'lens':
        f.push({ key: 'aperture', label: 'Aperture', unit: 'mm', min: 10, max: big, step: 1 });
        f.push({ key: 'thickness', label: 'Thickness', unit: 'mm', min: 2, max: Math.round(D / 2), step: 1 });
        break;
      case 'freeform':
        f.push({ key: 'thickness', label: 'Thickness', unit: 'mm', min: 2, max: 30, step: 1 });
        if (o.closed) f.push({ key: 'fill', label: 'Shape', options: [['filled', 'Filled (solid)'], ['outline', 'Outline (wall)']] });
        break;
      default:
        break;
    }
    if (o.type !== 'point' && o.type !== 'receiver' && o.type !== 'circle') {
      f.push({ key: 'angleDeg', label: 'Rotation', unit: '°', min: -180, max: 180, step: 1 });
    }
    // Checkbox (check: true), last: the far-field circle's label for a source.
    // Offered only in the Far-field workspace, where the marks are drawn.
    if (o.kind === 'source') f.push({ key: 'farLabel', label: 'Far-field label', check: true, showIf: () => !!(RT.app && RT.app.ws === 'farfield') });
    return f;
  }

  RT.MATERIALS = MATERIALS;
  RT.TYPES = TYPES;
  RT.signal = signal;
  RT.chirp = chirp;
  RT.tonesOf = tonesOf;
  RT.MAX_TONES = MAX_TONES;
  RT.objects = {
    isCurve, isRxArray, insidePoly, strokeSegments,
    create, clone, resetCounters, toLocal, toWorld, lensGeom, parabolaDepth,
    insideLocal, boundRadius, rasterize, buildElements, handles, hit, schema,
    setTank, spanLength, recolor, elementPositions, laserHalfHeight, LASER_BODY,
    exportCounters, importCounters, restore, syncPathKind, blob,
    trigger, clearTriggers, triggerTimes,
    obstacleCells, sheetSigma, isThin,
  };
})();
