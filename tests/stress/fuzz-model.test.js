// Fuzzing the model: every property of every object type at its limits and
// at random values, then rasterise, build emitters and run. Nothing may
// throw and the field must stay finite. Deterministic (seeded).
const { test, assert, allFinite, rng, note } = require('../lib/harness');
const { RT } = require('../lib/load');
const O = RT.objects;
const K = RT.const;

function exercise(objs, W = 300, H = 200, steps = 15) {
  const sim = new RT.Simulation(W, H);
  O.setTank(W, H);
  O.rasterize(sim, objs);
  O.buildElements(sim, objs);
  RT.paths.resetAll(objs);
  for (let s = 0; s < steps; s++) { RT.paths.advanceAll(objs, sim, K.DT); sim.step(); }
  allFinite(sim.p, 'p');
}

test('every numeric property at min, max, 0 and mid-range, for every type', () => {
  O.setTank(300, 200);
  let cases = 0;
  for (const t of Object.keys(RT.TYPES)) {
    const probe = O.create(t, 150, 100);
    for (const f of O.schema(probe)) {
      if (f.min === undefined) continue;
      for (const v of [f.min, f.max, Math.max(f.min, Math.min(0, f.max)), (f.min + f.max) / 2]) {
        const o = O.create(t, 150, 100, t === 'path' ? { carries: 'obstacle' } : {});
        if (f.key === 'angleDeg') o.angle = RT.rad(v); else o[f.key] = v;
        try { exercise([o]); } catch (e) { throw new Error(`${t}.${f.key} = ${v}: ${e.message}`); }
        cases++;
      }
    }
  }
  note(`${cases} cases`);
}, { timeout: 600000 });

test('every select option of every type (materials, shapes, waveforms, carried objects)', () => {
  O.setTank(300, 200);
  let cases = 0;
  for (const t of Object.keys(RT.TYPES)) {
    const probe = O.create(t, 150, 100);
    for (const f of O.schema(probe)) {
      if (!f.options) continue;
      for (const [val] of f.options) {
        const o = O.create(t, 150, 100, { [f.key]: val });
        if (t === 'path') o.carries = f.key === 'carries' ? val : 'obstacle';
        try { exercise([o]); } catch (e) { throw new Error(`${t}.${f.key} = ${val}: ${e.message}`); }
        cases++;
      }
    }
  }
  note(`${cases} cases`);
}, { timeout: 600000 });

test('400 random objects with random properties, one at a time', () => {
  const r = rng(20261223);
  const types = Object.keys(RT.TYPES);
  O.setTank(300, 200);
  for (let n = 0; n < 400; n++) {
    const t = types[Math.floor(r() * types.length)];
    const o = O.create(t, 20 + r() * 260, 20 + r() * 160, { angle: r() * 6.3 });
    for (const f of O.schema(o)) {
      if (f.min !== undefined && r() < 0.6) { const v = f.min + r() * (f.max - f.min); if (f.key === 'angleDeg') o.angle = RT.rad(v); else o[f.key] = f.step >= 1 ? Math.round(v) : v; }
      if (f.options && r() < 0.6) o[f.key] = f.options[Math.floor(r() * f.options.length)][0];
    }
    try { exercise([o], 300, 200, 8); } catch (e) { throw new Error(`#${n} ${t} ${JSON.stringify(o).slice(0, 300)}: ${e.message}`); }
  }
});

test('objects partly or wholly outside the tank', () => {
  O.setTank(200, 150);
  const objs = Object.keys(RT.TYPES).flatMap((t) => [O.create(t, -50, -50), O.create(t, 250, 75), O.create(t, 199, 149)]);
  exercise(objs, 200, 150);
});
