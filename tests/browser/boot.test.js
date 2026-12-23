// The page loads from file://, every workspace and preset runs, every view and theme draws.
const { test, assert } = require('../lib/harness');
const { withPage } = require('../lib/browser');

test('page loads with no errors and the simulation runs', () => withPage(async (page, h) => {
  const t0 = await h.ev(() => RT.app.sim.time);
  await h.frames(15);
  assert.ok(await h.ev(() => RT.app.sim.time) > t0, 'time did not advance');
  assert.equal(await h.ev(() => document.querySelectorAll('script').length), 16);
}));

test('every preset of every workspace loads and runs for a moment', () => withPage(async (page, h) => {
  const res = await h.ev(async () => {
    const A = RT.app, out = [];
    for (const ws of ['tank', 'doppler', 'farfield']) {
      A.setWorkspace(ws);
      for (const [k] of A.workspacePresets()) {
        A.loadPreset(k);
        A.advance(60);
        await new Promise((r) => requestAnimationFrame(r));
        let bad = 0;
        for (let i = 0; i < A.sim.p.length; i += 97) if (!Number.isFinite(A.sim.p[i])) bad++;
        out.push([ws, k, A.objects.length, bad, A.lastError ? A.lastError.message : null]);
      }
    }
    return out;
  });
  assert.ok(res.length >= 27, `only ${res.length} presets`);
  for (const [ws, k, n, bad, err] of res) {
    assert.equal(err, null, `${ws}/${k}`);
    assert.equal(bad, 0, `${ws}/${k}: non-finite field`);
    if (!k.endsWith('empty')) assert.ok(n > 0, `${ws}/${k}: no objects`);
  }
}), { timeout: 240000 });

test('2D, 3D and split views draw in every workspace', () => withPage(async (page, h) => {
  for (const ws of ['Stationary', 'Doppler', 'Far field']) {
    await h.menu('Workspace', ws);
    for (const v of ['3D', 'Split', '2D top']) { await h.menu('View', v); await h.frames(3); }
  }
}));

test('every theme applies and the page keeps drawing', () => withPage(async (page, h) => {
  const names = await h.ev(() => Object.keys(RT.themes));
  assert.ok(names.length >= 5);
  for (const t of names) {
    await h.menu('Preferences', 'Theme', await h.ev((k) => RT.themes[k].label, t));
    assert.equal(await h.ev(() => RT.themeName), t);
    await h.frames(3);
  }
}));

test('extra viewports: a 2D view and a beam pattern, then close them', () => withPage(async (page, h) => {
  await h.menu('Workspace', 'Far field');
  await h.menu('View', 'Close extra viewports'); // the beam pattern that opens on the first visit
  await h.menu('View', 'Add viewport', '2D view');
  await h.menu('View', 'Add viewport', 'Beam pattern');
  assert.equal(await h.ev(() => RT.app.viewports.length), 2);
  await h.frames(5);
  await page.click('.menu-btn:text-is("View")');
  assert.equal(await page.locator('.menu-pop .mi', { hasText: 'Add viewport' }).first().isDisabled(), true, 'third viewport allowed');
  await page.keyboard.press('Escape');
  await h.menu('View', 'Close extra viewports');
  assert.equal(await h.ev(() => RT.app.viewports.length), 0);
}));
