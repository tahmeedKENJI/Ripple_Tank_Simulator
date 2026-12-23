// The wave speed setting: waves really travel at the chosen speed.
const { test, near, note } = require('../lib/harness');
const { RT } = require('../lib/load');
const { run, freq, wavelength, K } = require('../lib/measure');

for (const c of [150, 300, 1000]) {
  test(`f × λ equals the wave speed at c = ${c} mm/s`, () => {
    RT.setWaveSpeed(c);
    try {
      const f = c / 20; // 20 mm waves
      const { sim, rec } = run(500, 200, [RT.objects.create('point', 60, 100, { freq: f })], [[300, 100]], 300 / c + 12 / f);
      const lam = wavelength(sim, 100, 150, 400), fr = freq(rec[0], 300 / c + 2 / f, 300 / c + 12 / f);
      note(`λ ${lam.toFixed(2)} mm, f ${fr.toFixed(2)} Hz, f·λ ${(fr * lam).toFixed(1)} mm/s`);
      near(fr * lam, c, 0.01 * c, 'f·λ');
    } finally { RT.setWaveSpeed(K.C_DEFAULT); }
  });
}
