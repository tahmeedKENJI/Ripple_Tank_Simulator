// Measurement helpers for the physics tests: run a scene and record probes,
// frequency from zero crossings, wavelength along a row, phasors.
const { RT } = require('./load');
const K = RT.const;

/** Run objects in a W x H tank for `secs`; probes are [x, y] or () => [x, y]. */
function run(W, H, objs, probes, secs, { edges = 'absorb', each } = {}) {
  const sim = new RT.Simulation(W, H);
  sim.edges = edges;
  RT.objects.setTank(W, H);
  RT.objects.rasterize(sim, objs);
  RT.objects.buildElements(sim, objs);
  RT.paths.resetAll(objs);
  RT.paths.stampObstacles(objs, sim);
  const steps = Math.round(secs / K.DT);
  const rec = probes.map(() => new Float64Array(steps));
  for (let s = 0; s < steps; s++) {
    RT.paths.advanceAll(objs, sim, K.DT);
    sim.step();
    for (let k = 0; k < probes.length; k++) {
      const p = probes[k], [x, y] = typeof p === 'function' ? p() : p;
      rec[k][s] = sim.sample(x, y);
    }
    if (each) each(sim, s);
  }
  return { sim, rec };
}

/** Mean frequency of a recorded signal between t0 and t1 (rising zero crossings). */
function freq(sig, t0, t1) {
  const a = Math.round(t0 / K.DT), b = Math.min(sig.length, Math.round(t1 / K.DT));
  let mean = 0;
  for (let i = a; i < b; i++) mean += sig[i];
  mean /= b - a;
  const zc = [];
  for (let i = a + 1; i < b; i++) {
    const p = sig[i - 1] - mean, q = sig[i] - mean;
    if (p < 0 && q >= 0) zc.push((i - 1 + p / (p - q)) * K.DT);
  }
  return zc.length < 3 ? NaN : (zc.length - 1) / (zc[zc.length - 1] - zc[0]);
}

/** Wavelength along row y between x0 and x1 (spatial zero crossings). */
function wavelength(sim, y, x0, x1) {
  const zc = [];
  let prev = sim.sample(x0, y);
  for (let x = x0 + 0.25; x <= x1; x += 0.25) {
    const v = sim.sample(x, y);
    if (prev < 0 && v >= 0) zc.push(x);
    prev = v;
  }
  return (zc[zc.length - 1] - zc[0]) / (zc.length - 1);
}

/** Complex amplitude at frequency f of each probe, averaged over [t0, t1]. */
function phasors(W, H, objs, probes, f, t0, t1) {
  const acc = probes.map(() => [0, 0]);
  const n0 = Math.round(t0 / K.DT), n1 = Math.round(t1 / K.DT);
  run(W, H, objs, [], t1, {
    each: (sim, s) => {
      if (s < n0) return;
      const w = 2 * Math.PI * f * sim.time;
      probes.forEach((p, k) => { const v = sim.sample(p[0], p[1]); acc[k][0] += v * Math.cos(w); acc[k][1] += v * Math.sin(w); });
    },
  });
  return acc.map(([a, b]) => [(2 * a) / (n1 - n0), (2 * b) / (n1 - n0)]);
}

const amp = (z) => Math.hypot(z[0], z[1]);

module.exports = { run, freq, wavelength, phasors, amp, K };
