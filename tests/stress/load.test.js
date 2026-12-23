// Heavy scenes and extreme settings.
const { test, assert, allFinite, rng, note } = require('../lib/harness');
const { RT } = require('../lib/load');
const O = RT.objects;
const K = RT.const;

test('150 random objects (moving ones included) in a 600 × 400 tank for 300 steps', () => {
  const r = rng(7);
  const W = 600, H = 400;
  O.setTank(W, H);
  const types = Object.keys(RT.TYPES);
  const objs = [];
  for (let n = 0; n < 150; n++) {
    const t = types[Math.floor(r() * types.length)];
    const extra = t === 'path' ? { carries: ['source', 'receiver', 'obstacle'][n % 3], speed: 20 + r() * 200 } : {};
    objs.push(O.create(t, 20 + r() * (W - 40), 20 + r() * (H - 40), { angle: r() * 6.3, ...extra }));
  }
  const sim = new RT.Simulation(W, H);
  O.rasterize(sim, objs); O.buildElements(sim, objs); RT.paths.resetAll(objs);
  const t0 = Date.now();
  for (let s = 0; s < 300; s++) { RT.paths.advanceAll(objs, sim, K.DT); sim.step(); }
  note(`${((Date.now() - t0) / 300).toFixed(1)} ms per step`);
  allFinite(sim.p, 'p');
}, { timeout: 300000 });

test('largest tank (1000 × 800) with the far-field transform running', () => {
  const [W, H] = K.TANK_MAX;
  O.setTank(W, H);
  // Near the left edge so the waves reach the contour within a few hundred steps.
  const objs = [O.create('array', 90, H / 2, { freq: 25 })];
  const sim = new RT.Simulation(W, H);
  O.rasterize(sim, objs); O.buildElements(sim, objs);
  const ff = new RT.FarField(); ff.setFreq(25);
  sim.step(); ff.accumulate(sim); sim.step(); ff.accumulate(sim);
  assert.equal(ff.pattern(360), null, 'nothing on the contour yet: no pattern (not NaNs)');
  const t0 = Date.now();
  for (let s = 0; s < 300; s++) { sim.step(); ff.accumulate(sim); }
  note(`${((Date.now() - t0) / 300).toFixed(1)} ms per step`);
  allFinite(sim.p, 'p');
  const pat = ff.pattern(360);
  assert.ok(pat && pat.every(Number.isFinite), 'pattern');
}, { timeout: 300000 });

test('smallest tank with every source type', () => {
  const [W, H] = K.TANK_MIN;
  O.setTank(W, H);
  const objs = ['point', 'array', 'linesrc', 'headlight', 'laser', 'curvesrc'].map((t) => O.create(t, W / 2, H / 2));
  const sim = new RT.Simulation(W, H);
  O.rasterize(sim, objs); O.buildElements(sim, objs);
  for (let s = 0; s < 500; s++) sim.step();
  allFinite(sim.p, 'p');
});

for (const c of [K.C_MIN, K.C_MAX]) {
  for (const f of [3, K.FREQ_MAX]) {
    test(`wave speed ${c} mm/s with a ${f} Hz source, both edge types`, () => {
      RT.setWaveSpeed(c);
      try {
        for (const edges of ['absorb', 'reflect']) {
          O.setTank(300, 200);
          const objs = [O.create('point', 150, 100, { freq: f }), O.create('box', 220, 100, { material: 'partial', reflect: 0 }), O.create('lens', 80, 100, { material: 'refractive' })];
          const sim = new RT.Simulation(300, 200); sim.edges = edges;
          O.rasterize(sim, objs); O.buildElements(sim, objs);
          for (let s = 0; s < 800; s++) sim.step();
          allFinite(sim.p, `${edges} p`);
        }
      } finally { RT.setWaveSpeed(K.C_DEFAULT); }
    }, { timeout: 120000 });
  }
}
