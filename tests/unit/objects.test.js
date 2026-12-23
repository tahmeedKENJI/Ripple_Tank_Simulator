// Model: object creation, schemas, rasterisation of every obstacle and material.
const { test, assert, near, allFinite } = require('../lib/harness');
const { RT, scene } = require('../lib/load');
const O = RT.objects;

const OBSTACLES = ['line', 'parabola', 'box', 'circle', 'lens', 'freeform'];
const MATERIALS = Object.keys(RT.MATERIALS);

test('every object type can be created with finite defaults', () => {
  O.setTank(400, 250);
  for (const t of Object.keys(RT.TYPES)) {
    const o = O.create(t, 200, 120);
    assert.equal(o.type, t);
    for (const [k, v] of Object.entries(o)) if (typeof v === 'number') assert.ok(Number.isFinite(v), `${t}.${k} = ${v}`);
  }
});

test('schema fields: min <= default <= max for every type', () => {
  O.setTank(400, 250);
  for (const t of Object.keys(RT.TYPES)) {
    const o = O.create(t, 200, 120);
    for (const f of O.schema(o)) {
      if (f.min === undefined || typeof o[f.key] !== 'number') continue;
      assert.ok(f.min <= f.max, `${t}.${f.key} min > max`);
      assert.ok(o[f.key] >= f.min - 1e-9 && o[f.key] <= f.max + 1e-9, `${t}.${f.key} default ${o[f.key]} outside ${f.min}..${f.max}`);
    }
  }
});

test('sheetSigma: 0 at 0 %, grows with reflectivity, finite at the top of the range', () => {
  assert.equal(O.sheetSigma(0), 0);
  let prev = -1;
  for (let r = 0; r <= 0.99; r += 0.01) { const s = O.sheetSigma(r); assert.ok(s > prev); prev = s; }
  assert.ok(Number.isFinite(O.sheetSigma(1)));
});

test('obstacleCells: every obstacle × material × reflectivity (0, 1, 50, 99 %) builds finite cells', () => {
  const sim = new RT.Simulation(300, 200);
  O.setTank(300, 200);
  for (const t of OBSTACLES) for (const m of MATERIALS) for (const reflect of [0, 1, 50, 99]) {
    const extra = t === 'freeform' ? { pts: [[-40, 0], [0, -30], [40, 0]] } : {};
    for (const moving of [false, true]) {
      const o = O.create(t, 150, 100, { material: m, reflect, ...extra });
      const st = O.obstacleCells(sim, o, moving);
      assert.ok(st.cells.length > 0, `${t}/${m}/${reflect}: no cells`);
      for (const k of ['c2', 'absorb', 'pdamp', 'opaque']) allFinite(st[k], `${t}/${m}/${reflect}.${k}`);
    }
  }
});

test('partly reflective 0 % thin wall leaves plain water (no damping)', () => {
  const sim = new RT.Simulation(300, 200);
  const st = O.obstacleCells(sim, O.create('line', 150, 100, { material: 'partial', reflect: 0 }));
  assert.ok(st.cells.length > 0);
  assert.ok([...st.pdamp].every((v) => v === 0) && [...st.absorb].every((v) => v === 0));
});

test('rasterize + finalizeMedium for a scene with every obstacle and material', () => {
  O.setTank(400, 250);
  const objs = [];
  let x = 40;
  for (const t of OBSTACLES) {
    for (const m of MATERIALS) objs.push(O.create(t, x, 30 + 50 * MATERIALS.indexOf(m), { material: m, pts: [[-15, 0], [0, -10], [15, 0]] }));
    x += 60;
  }
  const sim = scene(400, 250, objs);
  for (let i = 0; i < 50; i++) sim.step();
  allFinite(sim.p, 'p');
});

test('hit testing and handles exist for every type', () => {
  O.setTank(400, 250);
  for (const t of Object.keys(RT.TYPES)) {
    const o = O.create(t, 200, 120);
    assert.ok(Array.isArray(O.handles(o)), t);
    assert.ok(Number.isFinite(O.boundRadius(o)), t);
  }
});

test('checkbox fields default to a boolean and survive restore', () => {
  O.setTank(400, 250);
  for (const t of Object.keys(RT.TYPES)) {
    const o = O.create(t, 200, 120, t === 'path' ? { carries: 'source' } : {});
    for (const f of O.schema(o).filter((x) => x.check)) {
      assert.equal(typeof o[f.key], 'boolean', `${t}.${f.key}`);
      const back = O.restore(JSON.parse(JSON.stringify({ ...o, [f.key]: false })));
      assert.equal(back[f.key], false, `${t}.${f.key} after restore`);
    }
  }
});
