// The page under abuse: random UI actions, every Properties box fed bad and
// edge values, rapid workspace switching. The animation must keep running.
const { test, assert, rng, note } = require('../lib/harness');
const { withPage } = require('../lib/browser');

test('every Properties number box: min, max, 0, negative, huge, text, empty', () => withPage(async (page, h) => {
  const types = await h.ev(() => Object.keys(RT.TYPES));
  let boxes = 0;
  for (const t of types) {
    const ws = t === 'path' ? 'doppler' : 'tank';
    await h.ev(([type, w]) => {
      const A = RT.app;
      A.setWorkspace(w); A.clearAll();
      const o = RT.objects.create(type, 200, 120, type === 'path' ? { carries: 'obstacle' } : (RT.TYPES[type].kind === 'obstacle' ? { material: 'partial' } : {}));
      A.add(o); A.select(o); A.setRunning(true);
    }, [t, ws]);
    const keys = await page.$$eval('#inspector [data-num]', (els) => els.map((e) => e.dataset.num));
    for (const key of keys) {
      const sel = `#inspector [data-num="${key}"]`;
      for (const v of ['0', '-1', '1e9', '', '99.5', '-0', '1e-9', 'abc', '--', '.']) {
        if (!(await page.isVisible(sel))) break;
        if (/^[-\d.e]*$/.test(v) && !/^(--|\.)$/.test(v)) await page.fill(sel, v);
        else { await page.click(sel, { clickCount: 3 }); await page.keyboard.type(v); } // what a person can type
        await page.press(sel, 'Enter');
      }
      boxes++;
    }
    const t0 = await h.ev(() => RT.app.sim.time);
    await h.frames(4);
    assert.ok(await h.ev(() => RT.app.sim.time) > t0, `${t}: simulation stopped`);
    assert.equal(await h.ev(() => (RT.app.lastError ? RT.app.lastError.message : null)), null, t);
  }
  note(`${boxes} number boxes`);
}), { timeout: 600000 });

test('500 random UI actions keep the page alive', () => withPage(async (page, h) => {
  const r = rng(42);
  const log = [];
  const actions = [
    ['workspace', () => h.ev((w) => RT.app.setWorkspace(w), ['tank', 'doppler', 'farfield'][Math.floor(r() * 3)])],
    ['preset', () => h.ev((u) => { const p = RT.app.workspacePresets(); RT.app.loadPreset(p[Math.floor(u * p.length)][0]); }, r())],
    ['add', () => h.ev(([u, x, y]) => {
      const types = Object.keys(RT.TYPES).filter((t) => t !== 'path' || RT.app.ws === 'doppler');
      const t = types[Math.floor(u * types.length)];
      RT.app.add(RT.objects.create(t, x * RT.app.sim.W, y * RT.app.sim.H, t === 'path' ? { carries: 'obstacle' } : {}));
    }, [r(), r(), r()])],
    ['tweak', () => h.ev(([u, v]) => {
      const A = RT.app; if (!A.objects.length) return;
      const o = A.objects[Math.floor(u * A.objects.length)];
      const fs = RT.objects.schema(o).filter((f) => f.min !== undefined);
      if (!fs.length) return;
      const f = fs[Math.floor(v * fs.length)];
      o[f.key] = f.key === 'angleDeg' ? o[f.key] : f.min + v * (f.max - f.min);
      A.objectChanged(o);
    }, [r(), r()])],
    ['delete', () => h.ev((u) => { const A = RT.app; if (A.objects.length) A.removeMany([A.objects[Math.floor(u * A.objects.length)]]); }, r())],
    ['select', () => h.ev((u) => { const A = RT.app; A.select(A.objects.length ? A.objects[Math.floor(u * A.objects.length)] : null); }, r())],
    ['view', () => h.ev((u) => RT.app.setView(u < 0.8 ? '2d' : 'split'), r())],
    ['viewport', () => h.ev((u) => { const A = RT.app; if (A.viewports.length && u < 0.5) A.removeViewport(A.viewports[0]); else if (A.viewports.length < 2) A.addViewport(u < 0.75 ? '2d' : 'beam'); }, r())],
    ['speed', () => h.ev((u) => RT.app.setWaveSpeed(50 + u * 950), r())],
    ['edges', () => h.ev((u) => RT.app.setEdges(u < 0.5 ? 'absorb' : 'reflect'), r())],
    ['tank', () => h.ev(([u, v]) => RT.app.resizeTank(120 + u * 600, 80 + v * 400), [r(), r()])],
    ['play', () => h.ev(() => RT.app.setRunning(!RT.app.running))],
    ['frames', () => h.frames(2)],
  ];
  for (let i = 0; i < 500; i++) {
    const [name, act] = actions[Math.floor(r() * actions.length)];
    log.push(name);
    try { await act(); } catch (e) { throw new Error(`action ${i} (${name}) after ${log.slice(-6).join(', ')}: ${e.message}`); }
    if (i % 25 === 0) {
      const err = await h.ev(() => (RT.app.lastError ? RT.app.lastError.message : null));
      assert.equal(err, null, `after ${log.slice(-6).join(', ')}`);
    }
  }
  await h.ev(() => RT.app.setRunning(true));
  const t0 = await h.ev(() => RT.app.sim.time);
  await h.frames(10);
  assert.ok(await h.ev(() => RT.app.sim.time) > t0, 'simulation stopped');
}), { timeout: 600000 });

test('rapid workspace switching via the menu (30 times)', () => withPage(async (page, h) => {
  for (let i = 0; i < 30; i++) await h.menu('Workspace', ['Doppler', 'Far field', 'Stationary'][i % 3]);
  assert.equal(await h.ev(() => RT.app.ws), 'tank');
}), { timeout: 300000 });
