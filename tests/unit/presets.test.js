// Every built-in preset builds, rasterises and runs without NaNs.
const { test, assert, allFinite } = require('../lib/harness');
const { RT, scene } = require('../lib/load');

for (const [key, p] of Object.entries(RT.presets)) {
  test(`preset ${key} (${p.ws || 'tank'}) builds and runs`, () => {
    const [W, H] = p.tank || [400, 250];
    RT.objects.setTank(W, H);
    const objs = p.build(W, H);
    assert.ok(Array.isArray(objs));
    const sim = scene(W, H, objs);
    for (let i = 0; i < 40; i++) { RT.paths.advanceAll(objs, sim, RT.const.DT); sim.step(); }
    allFinite(sim.p, `${key}: p`);
  });
}
