// Regression tests for the bugs reported after the menu-bar release
// (2026-12-23). Each one failed before its fix.
const { test, assert } = require('../lib/harness');
const { withPage } = require('../lib/browser');

test('reflectivity 0 % does not freeze the simulation (typed and slider)', () => withPage(async (page, h) => {
  await h.ev(() => {
    const A = RT.app;
    A.clearAll();
    A.add(RT.objects.create('point', 100, 125));
    const wall = RT.objects.create('line', 220, 125, { material: 'partial', reflect: 50, angleDeg: 90, length: 150 });
    A.add(wall);
    A.select(wall);
    A.setRunning(true);
  });
  for (const how of ['typed', 'slider']) {
    if (how === 'typed') {
      await page.fill('#inspector [data-num="reflect"]', '0');
      await page.press('#inspector [data-num="reflect"]', 'Enter');
    } else {
      await page.fill('#inspector [data-num="reflect"]', '40');
      await page.press('#inspector [data-num="reflect"]', 'Enter');
      await page.$eval('#inspector input[type=range][data-key="reflect"]', (r) => { r.value = '0'; r.dispatchEvent(new Event('input', { bubbles: true })); });
    }
    assert.equal(await h.ev(() => RT.app.selected.reflect), 0, how);
    const t0 = await h.ev(() => RT.app.sim.time);
    await h.frames(20);
    const t1 = await h.ev(() => RT.app.sim.time);
    assert.ok(t1 > t0, `${how}: simulation stopped at t = ${t0}`);
  }
}));

test('Create › Paths is enabled in the Doppler workspace (and only there)', () => withPage(async (page, h) => {
  const pathsDisabled = async () => {
    await page.click('.menu-btn:text-is("Create")');
    const d = await page.locator('.menu-pop .mi', { hasText: 'Paths' }).first().isDisabled();
    await page.keyboard.press('Escape');
    return d;
  };
  assert.equal(await pathsDisabled(), true, 'Stationary');
  await h.menu('Workspace', 'Doppler');
  assert.equal(await h.ev(() => RT.app.ws), 'doppler');
  assert.equal(await pathsDisabled(), false, 'Doppler');
  for (const [label, tool] of [['Line', 'dline'], ['Circle', 'dcircle'], ['Pen', 'pen'], ['Free draw', 'free']]) {
    await h.menu('Create', 'Paths', label);
    assert.equal(await h.ev(() => RT.app.tool), tool, label);
  }
  await h.menu('Workspace', 'Far field');
  assert.equal(await pathsDisabled(), true, 'Far field');
  await h.menu('Workspace', 'Doppler');
  assert.equal(await pathsDisabled(), false, 'Doppler again');
}));

test('far-field workspace shows where the beam pattern is measured', () => withPage(async (page, h) => {
  await h.menu('Workspace', 'Far field');
  const calls = await h.ev(async () => {
    const v = RT.app.mainR2d, seen = { contour: 0, start: 0 };
    const c = v.drawFarFieldContour.bind(v), s = v.drawFarFieldDistance.bind(v);
    v.drawFarFieldContour = () => { seen.contour++; c(); };
    v.drawFarFieldDistance = () => { seen.start++; s(); };
    await new Promise((r) => setTimeout(r, 300));
    return seen;
  });
  assert.ok(calls.contour > 0, 'contour not drawn');
  assert.ok(calls.start > 0, 'far-field start not drawn');
  // The beam viewport says where its numbers come from.
  assert.equal(await h.ev(() => RT.app.viewports.some((v) => v.type === 'beam')), true);
}));

test('far-field boundary shows for every source type, selected or not', () => withPage(async (page, h) => {
  await h.menu('Workspace', 'Far field');
  const res = await h.ev(() => {
    const A = RT.app, out = {};
    for (const t of ['point', 'array', 'linesrc', 'headlight', 'laser', 'curvesrc']) {
      A.clearAll();
      const o = RT.objects.create(t, 450, 350, { freq: 25 });
      A.add(o);
      A.select(null);
      const scene = A.mainR2d.farFieldInfo();
      A.select(o);
      const sel = A.mainR2d.farFieldInfo();
      out[t] = [scene && scene.scope, sel && sel.scope, sel && Math.round(sel.R)];
    }
    return out;
  });
  for (const [t, [scene, sel, R]] of Object.entries(res)) {
    assert.equal(scene, 'scene', `${t}: nothing without a selection`);
    assert.equal(sel, 'source', `${t}: nothing when selected`);
    assert.ok(R > 0, `${t}: R`);
  }
}));
