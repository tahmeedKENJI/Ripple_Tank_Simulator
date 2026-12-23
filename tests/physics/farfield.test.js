// Far-field beam patterns from the near-to-far-field transform against theory.
const { test, assert, near, note } = require('../lib/harness');
const { RT } = require('../lib/load');
const { run, K } = require('../lib/measure');
const C = RT.objects.create;
const W = 700, H = 600, f = 25;

function pattern(objs, n = 720) {
  const ff = new RT.FarField();
  ff.setFreq(f);
  const secs = 2.6, steps = Math.round(secs / K.DT);
  run(W, H, objs, [], secs, { each: (sim, s) => { if (s > steps * 0.55) ff.accumulate(sim); } });
  return ff.pattern(n);
}
const lam = () => K.C_CELLS / f;
const array = (steer) => C('curvesrc', 350, 300 - (3.5 * lam()) / 2, { freq: f, shape: 'line', pts: [[0, 0], [0, (7 * lam()) / 2]], elements: 8, phasing: steer ? 'steer' : 'none', steer });

test('point source: round pattern (within 1 dB)', () => {
  const p = pattern([C('point', 350, 300, { freq: f })], 360);
  const minDb = 20 * Math.log10(Math.min(...p));
  note(`min ${minDb.toFixed(2)} dB`);
  assert.ok(minDb > -1, `dips to ${minDb} dB`);
}, { timeout: 300000 });

for (const steer of [0, 30, -45]) {
  test(`8 sources λ/2 apart, steered ${steer}°: peak and −3 dB width as theory`, () => {
    const L = RT.farfieldLobe(pattern([array(steer)]));
    const width = ((0.886 * 2) / 8 / Math.cos((steer * Math.PI) / 180)) * (180 / Math.PI);
    note(`peak ${L.peak.toFixed(1)}°, width ${L.width.toFixed(1)}° (theory ${steer}°, ${width.toFixed(1)}°)`);
    // A line of sources radiates to both sides of its axis (here the y axis),
    // so θ and 180° − θ are equal lobes: fold the peak onto -90°..90°.
    const pk = Math.abs(L.peak) > 90 ? Math.sign(L.peak || 1) * (180 - Math.abs(L.peak)) : L.peak;
    near(pk, steer, 1.5, 'peak');
    near(L.width, width, 0.08 * width, 'width');
  }, { timeout: 300000 });
}
