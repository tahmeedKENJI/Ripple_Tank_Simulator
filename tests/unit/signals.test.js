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

test('manual pulses: silent until triggered, one burst per trigger, then silent again', () => {
  const src = RT.objects.create('point', 0, 0, { wave: 'pulse', pulseMode: 'manual', freq: 15, repeat: 0.5 });
  const energy = (t0, t1) => { let e = 0; for (let t = t0; t < t1; t += 1e-3) e += RT.signal(src, t) ** 2; return e; };
  assert.equal(energy(0, 3), 0, 'sound before any trigger');
  RT.objects.trigger(src, 1.0);
  assert.equal(energy(0, 1.0), 0, 'sound before the trigger');
  const burst = energy(1.0, 1.4);
  assert.ok(burst > 1, 'no burst after the trigger');
  assert.ok(energy(1.4, 5) < 1e-6 * burst, 'it repeated');
  // Same burst as an automatic pulse from the same start.
  const auto = RT.objects.create('point', 0, 0, { wave: 'pulse', freq: 15, repeat: 6 });
  let diff = 0;
  for (let t = 0; t < 0.4; t += 1e-3) diff = Math.max(diff, Math.abs(RT.signal(src, 1.0 + t) - RT.signal(auto, t)));
  near(diff, 0, 1e-9, 'manual burst differs from the automatic one');
  RT.objects.trigger(src, 2.0);
  near(energy(2.0, 2.4), burst, 1e-6 * burst, 'second trigger');
  RT.objects.clearTriggers(src);
  assert.equal(energy(0, 5), 0, 'cleared triggers still sound');
});

test('manual pulse settings: Repeat hidden and Send pulse shown only in manual mode', () => {
  const o = RT.objects.create('point', 0, 0, { wave: 'pulse' });
  const shown = (key) => { const f = RT.objects.schema(o).find((x) => x.key === key); return !!f && (!f.showIf || f.showIf(o)); };
  assert.deepEqual([shown('pulseMode'), shown('repeat'), shown('sendPulse')], [true, true, false]);
  o.pulseMode = 'manual';
  assert.deepEqual([shown('pulseMode'), shown('repeat'), shown('sendPulse')], [true, false, true]);
  o.wave = 'sine';
  assert.deepEqual([shown('pulseMode'), shown('sendPulse')], [false, false]);
});

test('manual chirps: silent until triggered, one sweep per trigger, same sweep as automatic', () => {
  const opts = { wave: 'chirp', freq: 10, chirpTo: 40, chirpLen: 0.8, repeat: 1 };
  const man = RT.objects.create('point', 0, 0, { ...opts, pulseMode: 'manual' });
  const auto = RT.objects.create('point', 0, 0, opts);
  const energy = (src, t0, t1) => { let e = 0; for (let t = t0; t < t1; t += 1e-3) e += RT.signal(src, t) ** 2; return e; };
  assert.equal(energy(man, 0, 4), 0, 'sound before any trigger');
  RT.objects.trigger(man, 1.5);
  assert.equal(energy(man, 0, 1.5), 0, 'sound before the trigger');
  let diff = 0;
  for (let t = 0; t < 0.8; t += 1e-3) diff = Math.max(diff, Math.abs(RT.signal(man, 1.5 + t) - RT.signal(auto, t)));
  near(diff, 0, 1e-9, 'manual sweep differs from the automatic one');
  assert.ok(energy(man, 1.5, 2.3) > 1, 'no sweep');
  assert.equal(energy(man, 2.31, 6), 0, 'it repeated');
  RT.objects.clearTriggers(man);
});

test('manual chirp settings: labelled Sweeps / Send chirp, Repeat hidden in manual mode', () => {
  const o = RT.objects.create('point', 0, 0, { wave: 'chirp' });
  const field = (key) => RT.objects.schema(o).find((x) => x.key === key);
  const shown = (key) => { const f = field(key); return !!f && (!f.showIf || f.showIf(o)); };
  assert.equal(field('pulseMode').label, 'Sweeps');
  assert.deepEqual([shown('pulseMode'), shown('repeat'), shown('sendPulse')], [true, true, false]);
  o.pulseMode = 'manual';
  assert.deepEqual([shown('repeat'), shown('sendPulse')], [false, true]);
  assert.equal(field('sendPulse').label, 'Send chirp');
});
