// Long runs stay bounded: closed reflective tank (no losses) and every material at once.
const { test, assert, allFinite, note } = require('../lib/harness');
const { RT } = require('../lib/load');
const { run, K } = require('../lib/measure');
const C = RT.objects.create;

function energy(sim) { let e = 0; for (let i = 0; i < sim.p.length; i++) e += sim.p[i] * sim.p[i]; return e; }

test('reflecting edges, pulse, 20 s: energy neither grows nor blows up', () => {
  const objs = [C('point', 100, 80, { wave: 'pulse', repeat: 100, freq: 15 })];
  const es = [];
  const { sim } = run(220, 160, objs, [], 20, { edges: 'reflect', each: (s, i) => { if (i % 600 === 0) es.push(energy(s)); } });
  allFinite(sim.p, 'p');
  const tail = es.slice(5), lo = Math.min(...tail), hi = Math.max(...tail);
  note(`energy after the pulse: ${lo.toExponential(2)} … ${hi.toExponential(2)}`);
  assert.ok(hi < 3 * lo, 'energy drifts');
}, { timeout: 300000 });

test('every material together at 100 Hz and c = 1000 mm/s for 3 s: finite', () => {
  RT.setWaveSpeed(1000);
  try {
    const objs = [C('point', 60, 120, { freq: 100 }),
      ...['reflective', 'opaque', 'refractive', 'partial'].map((m, k) => C('box', 160 + 50 * k, 120, { w: 30, h: 60, material: m, reflect: 0 }))];
    const { sim } = run(400, 240, objs, [], 3);
    allFinite(sim.p, 'p');
  } finally { RT.setWaveSpeed(K.C_DEFAULT); }
}, { timeout: 300000 });

test('manual pulse in the solver: still water until triggered, then one pulse arriving at distance / c', () => {
  const { RT: R } = require('../lib/load');
  const src = C('point', 60, 100, { wave: 'pulse', pulseMode: 'manual', freq: 15 });
  const probe = [260, 100], tTrig = 0.5;
  let firstLoud = null, before = 0, peak = 0;
  run(400, 200, [src], [], 2.2, {
    each: (sim) => {
      const v = Math.abs(sim.sample(...probe));
      if (sim.time < tTrig) before = Math.max(before, Math.abs(sim.p.reduce((m, x) => Math.max(m, Math.abs(x)), 0)));
      if (Math.abs(sim.time - tTrig) < K.DT / 2) R.objects.trigger(src, sim.time);
      peak = Math.max(peak, v);
      if (firstLoud === null && v > 0.05 * 0.1) firstLoud = sim.time;
    },
  });
  R.objects.clearTriggers(src);
  assert.equal(before, 0, 'water moved before the trigger');
  assert.ok(peak > 0.005, `no pulse at the probe (peak ${peak})`);
  // Arrival of the burst's front: trigger + distance / c, within one burst length (3 / f).
  const expected = tTrig + 200 / K.C_CELLS;
  note(`front at ${firstLoud.toFixed(3)} s, expected after ${expected.toFixed(3)} s`);
  assert.ok(firstLoud > expected - 0.02 && firstLoud < expected + 3 / 15, `front at ${firstLoud}`);
}, { timeout: 120000 });
