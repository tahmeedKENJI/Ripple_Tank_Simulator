// Source waveforms: sine, multi-tone, chirp.
const { test, assert, near } = require('../lib/harness');
const { RT } = require('../lib/load');

/** Count rising zero crossings of f(t) over [t0, t1] (sampled finely). */
function freqOf(fn, t0, t1) {
  let n = 0, prev = fn(t0), first = null, last = null;
  const dt = 1e-4;
  for (let t = t0 + dt; t <= t1; t += dt) {
    const v = fn(t);
    if (prev < 0 && v >= 0) { if (first === null) first = t; last = t; n++; }
    prev = v;
  }
  return (n - 1) / (last - first);
}

test('sine source: frequency and amplitude', () => {
  const src = RT.objects.create('point', 0, 0, { freq: 12, amp: 1 });
  near(freqOf((t) => RT.signal(src, t), 1, 3), 12, 0.05, 'frequency');
  let peak = 0;
  for (let t = 1; t < 2; t += 1e-4) peak = Math.max(peak, Math.abs(RT.signal(src, t)));
  near(peak, 1, 0.02, 'amplitude');
});

test('chirp sweeps linearly from f0 to f1 over its length', () => {
  const src = RT.objects.create('point', 0, 0, { wave: 'chirp', freq: 10, chirpTo: 40, chirpLen: 2, repeat: 6 });
  // Instantaneous frequency at t: f0 + (f1 - f0) t / T. Measure over short windows away from the fades.
  for (const tc of [0.6, 1.0, 1.4]) {
    const f = freqOf((t) => RT.signal(src, t), tc - 0.1, tc + 0.1);
    near(f, 10 + 30 * tc / 2, 1.2, `f at ${tc}s`);
  }
  // Silent between sweeps.
  for (let t = 2.05; t < 5.9; t += 0.05) assert.equal(RT.signal(src, t), 0);
});
