// Far-field beam pattern from the simulation, by a near-to-far-field
// transform.
//
// The far field of a 2D source starts about 2 D² / λ away (D = aperture),
// usually well outside the tank. But every wave that leaves the tank passes
// through any closed contour around the sources, and the field on that
// contour fixes the field everywhere outside it. So:
//   1. Every step, accumulate the steady-state phasor U = A e^(i phi) at the
//      chosen frequency on a rectangle just inside the absorbing edge (and
//      on the cells either side, for the normal derivative). A running mean
//      that turns into a leaky average (time constant AVG_PERIODS periods)
//      keeps it current as things change.
//   2. On demand, integrate (Kirchhoff-Helmholtz, far-field form)
//        F(theta) ~ sum over the contour of [ -i k (r.n) U - dU/dn ] e^(-i k r.r') dl
//      for every direction r = (cos theta, sin theta).
// Angles follow the tank: 0 = +x (right), positive turns clockwise on screen
// (y points down). Only magnitudes are returned.
//
// Checked against a point source (round to within 0.5 dB) and a parabolic
// reflector (main lobe and sidelobes as a uniform aperture predicts); see
// the design process.
(function () {
  const K = RT.const;
  const AVG_PERIODS = 6;

  class FarField {
    constructor() {
      this.freq = 15;
      this.key = '';
      this.count = 0;
      this.valid = false;
    }

    /** Build the contour for this tank: a rectangle 4 cells inside the absorbing layer. */
    setup(sim) {
      const { W, H } = sim;
      const { x0, y0, x1, y1 } = contourRect(W, H);
      this.valid = sim.edges === 'absorb' && x1 - x0 > 10 && y1 - y0 > 10;
      this.key = `${W}x${H}:${sim.edges}`;
      this.W = W;
      const pts = []; // [cell, offset of the outward neighbour, nx, ny, x, y]
      if (this.valid) {
        // One side after another (pattern() samples every few points along them).
        for (let x = x0; x < x1; x++) pts.push([y0 * W + x, -W, 0, -1, x, y0]);
        for (let y = y0; y < y1; y++) pts.push([y * W + x1, 1, 1, 0, x1, y]);
        for (let x = x1; x > x0; x--) pts.push([y1 * W + x, W, 0, 1, x, y1]);
        for (let y = y1; y > y0; y--) pts.push([y * W + x0, -1, -1, 0, x0, y]);
      }
      const M = pts.length;
      this.M = M;
      this.cells = new Int32Array(3 * M); // cell, outer neighbour, inner neighbour
      this.geo = new Float32Array(4 * M); // nx, ny, x, y (relative to the tank centre)
      pts.forEach(([i, off, nx, ny, x, y], k) => {
        this.cells[3 * k] = i; this.cells[3 * k + 1] = i + off; this.cells[3 * k + 2] = i - off;
        this.geo[4 * k] = nx; this.geo[4 * k + 1] = ny; this.geo[4 * k + 2] = x - W / 2; this.geo[4 * k + 3] = y - H / 2;
      });
      this.re = new Float64Array(3 * M);
      this.im = new Float64Array(3 * M);
      this.count = 0;
    }

    reset() {
      if (this.re) { this.re.fill(0); this.im.fill(0); }
      this.count = 0;
    }

    setFreq(f) {
      if (f > 0 && Math.abs(f - this.freq) > 1e-9) { this.freq = f; this.reset(); }
    }

    /** Add the current field (after a solver step) to the running phasors. */
    accumulate(sim) {
      if (this.key !== `${sim.W}x${sim.H}:${sim.edges}`) this.setup(sim);
      if (!this.valid) return;
      const w = 2 * Math.PI * this.freq, t = sim.time;
      const c = 2 * Math.cos(w * t), s = 2 * Math.sin(w * t);
      const perStep = this.freq * K.DT; // periods per step
      this.count++;
      const a = Math.max(1 / this.count, perStep / AVG_PERIODS);
      const p = sim.p, cells = this.cells, re = this.re, im = this.im;
      for (let k = 0; k < cells.length; k++) {
        const v = p[cells[k]];
        re[k] += a * (v * c - re[k]);
        im[k] += a * (v * s - im[k]);
      }
    }

    /** Periods averaged so far. */
    get periods() { return this.count * this.freq * K.DT; }

    /**
     * Has the average run long enough since the last change? Waves need time
     * to cross the tank to the contour, then a few periods to average.
     */
    settled(sim) {
      const travel = Math.hypot(sim.W, sim.H) / K.C_CELLS;
      return this.count * K.DT >= travel + 4 / this.freq;
    }

    /**
     * Far-field magnitude for n directions (theta_j = 2 pi j / n), linear,
     * normalised to a peak of 1. Returns null when there is nothing to show.
     */
    pattern(n = 360) {
      if (!this.valid || this.count < 2) return null;
      const k = (2 * Math.PI * this.freq) / K.C_CELLS; // wavenumber, per cell
      const lambda = K.C_CELLS / this.freq;
      // Sample the contour every few cells when the wave is long (still < lambda / 6).
      const stride = Math.max(1, Math.floor(lambda / 6));
      const { cells, geo, re, im, M } = this;
      // Field and normal derivative at the used contour points.
      const pts = [];
      for (let q = 0; q < M; q += stride) {
        const ur = re[3 * q], ui = im[3 * q];
        const dr = (re[3 * q + 1] - re[3 * q + 2]) / 2, di = (im[3 * q + 1] - im[3 * q + 2]) / 2;
        pts.push(geo[4 * q], geo[4 * q + 1], geo[4 * q + 2], geo[4 * q + 3], ur, ui, dr, di);
      }
      void cells;
      const out = new Float32Array(n);
      let peak = 0;
      for (let j = 0; j < n; j++) {
        const th = (2 * Math.PI * j) / n, rx = Math.cos(th), ry = Math.sin(th);
        let sr = 0, si = 0;
        for (let q = 0; q < pts.length; q += 8) {
          const nx = pts[q], ny = pts[q + 1], x = pts[q + 2], y = pts[q + 3];
          const ur = pts[q + 4], ui = pts[q + 5], dr = pts[q + 6], di = pts[q + 7];
          const kn = k * (rx * nx + ry * ny);
          // integrand  -i k (r.n) U - dU/dn
          const ar = kn * ui - dr, ai = -kn * ur - di;
          const ph = -k * (rx * x + ry * y), cr = Math.cos(ph), ci = Math.sin(ph);
          sr += ar * cr - ai * ci;
          si += ar * ci + ai * cr;
        }
        const v = Math.hypot(sr, si);
        out[j] = v;
        if (v > peak) peak = v;
      }
      if (!(peak > 0)) return null;
      for (let j = 0; j < n; j++) out[j] /= peak;
      return out;
    }
  }

  /**
   * Main-lobe summary of a pattern (linear, peak 1): the peak direction (deg)
   * and the -3 dB width around it (deg), found by walking out from the peak.
   */
  function lobe(pat) {
    const n = pat.length;
    let jp = 0;
    for (let j = 1; j < n; j++) if (pat[j] > pat[jp]) jp = j;
    const half = Math.SQRT1_2;
    const walk = (dir) => {
      for (let s = 1; s < n / 2; s++) {
        const j = (jp + dir * s + n) % n, jPrev = (jp + dir * (s - 1) + n) % n;
        if (pat[j] < half) {
          const t = (pat[jPrev] - half) / (pat[jPrev] - pat[j] || 1);
          return (s - 1 + t) * (360 / n);
        }
      }
      return 180;
    };
    let peakDeg = (jp * 360) / n;
    if (peakDeg > 180) peakDeg -= 360;
    return { peak: peakDeg, width: walk(1) + walk(-1) };
  }

  /**
   * Where the far field starts. The radiating parts are circles [x, y, r]:
   * sources by their aperture (a point source has none), and, with
   * `withObstacles`, every obstacle by its bounding circle, since a lit
   * obstacle radiates too. D is the size of the smallest segment-aligned
   * span that holds them all, and the far field starts at
   *   R = max(2 D^2 / lambda, 2 lambda)
   * (the Fraunhofer distance, or a couple of wavelengths for a point-like
   * source). Returns { D, R, c: [x, y], rule: 'aperture' | 'wavelength' },
   * or null when there is no source.
   */
  function parts(o, tank) {
    const P = RT.paths, O = RT.objects;
    if (o.type === 'path') {
      if (!o.carries || o.carries === 'none') return [];
      const [x, y] = P.pos(o);
      if (o.carries === 'obstacle') {
        const ob = P.carriedObstacle(o);
        return [{ src: false, c: [x, y, O.boundRadius(ob)] }];
      }
      return o.carries === 'receiver' ? [] : [{ src: true, c: [x, y, 0] }];
    }
    if (o.kind === 'source') {
      switch (o.type) {
        case 'array': return [{ src: true, c: [o.x, o.y, o.length / 2] }];
        case 'linesrc': return [{ src: true, c: [o.x, o.y, o.span === 'full' ? Math.hypot(tank.W, tank.H) / 2 : o.length / 2] }];
        case 'laser': return [{ src: true, c: [o.x, o.y, o.width / 2] }];
        case 'headlight': return [{ src: true, c: [o.x, o.y, o.aperture / 2] }];
        case 'curvesrc': return P.elementPoints(o).map((q) => ({ src: true, c: [q[0], q[1], 0] }));
        default: return [{ src: true, c: [o.x, o.y, 0] }];
      }
    }
    if (o.kind === 'obstacle') return [{ src: false, c: [o.x, o.y, O.boundRadius(o)] }];
    return [];
  }

  function farFieldStart(objects, freq, tank, withObstacles = true) {
    const all = objects.flatMap((o) => parts(o, tank));
    if (!all.some((p) => p.src) || !(freq > 0)) return null;
    const cs = all.filter((p) => p.src || withObstacles).map((p) => p.c);
    // Widest pair (a single circle spans its own diameter).
    let D = 0, c = [cs[0][0], cs[0][1]];
    for (let i = 0; i < cs.length; i++) {
      const a = cs[i];
      if (2 * a[2] > D) { D = 2 * a[2]; c = [a[0], a[1]]; }
      for (let j = i + 1; j < cs.length; j++) {
        const b = cs[j], d = Math.hypot(b[0] - a[0], b[1] - a[1]), span = d + a[2] + b[2];
        if (span > D) {
          D = span;
          const ux = (b[0] - a[0]) / d, uy = (b[1] - a[1]) / d, s = (b[2] - a[2]) / 2;
          c = [(a[0] + b[0]) / 2 + ux * s, (a[1] + b[1]) / 2 + uy * s];
        }
      }
    }
    const lambda = K.C_CELLS / freq;
    const fr = (2 * D * D) / lambda;
    return fr >= 2 * lambda ? { D, R: fr, c, rule: 'aperture' } : { D, R: 2 * lambda, c, rule: 'wavelength' };
  }

  /** The contour the far field is computed from, as a rectangle in cells, for drawing. */
  function contourRect(W, H) {
    const m = K.SPONGE + 4;
    return { x0: m, y0: m, x1: W - 1 - m, y1: H - 1 - m };
  }

  RT.FarField = FarField;
  RT.farfieldLobe = lobe;
  RT.farFieldStart = farFieldStart;
  RT.farfieldContour = contourRect;
})();
