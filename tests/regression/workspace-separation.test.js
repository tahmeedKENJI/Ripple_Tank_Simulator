// Each workspace's features stay in it (requested 2026-12-23): far-field
// tools only in Far field, paths only in Doppler, and each workspace keeps
// its own extra viewports.
const { test, assert } = require('../lib/harness');
const { withPage } = require('../lib/browser');

const itemDisabled = async (page, top, sub, label) => {
  await page.click(`.menu-btn:text-is("${top}")`);
  let pop = page.locator('.menu-pop').first();
  if (sub) { await pop.locator('.mi', { hasText: sub }).first().hover(); await page.waitForSelector('.menu-pop >> nth=1'); pop = page.locator('.menu-pop').nth(1); }
  const d = await pop.locator('.mi', { hasText: label }).first().isDisabled();
  await page.keyboard.press('Escape');
  return d;
};

test('far-field features are disabled outside Far field; paths outside Doppler', () => withPage(async (page, h) => {
  const want = {
    Stationary: { beamVp: true, overlay: true, paths: true },
    Doppler: { beamVp: true, overlay: true, paths: false },
    'Far field': { beamVp: false, overlay: false, paths: true },
  };
  for (const [ws, w] of Object.entries(want)) {
    await h.menu('Workspace', ws);
    assert.equal(await itemDisabled(page, 'View', 'Add viewport', 'Beam pattern'), w.beamVp, `${ws}: beam viewport item`);
    assert.equal(await itemDisabled(page, 'View', null, 'Beam pattern on the tank'), w.overlay, `${ws}: beam on tank item`);
    assert.equal(await itemDisabled(page, 'Create', null, 'Paths'), w.paths, `${ws}: Paths`);
  }
  // Turned on in Far field, the overlay does nothing elsewhere.
  await h.menu('Workspace', 'Far field');
  await h.menu('View', 'Beam pattern on the tank');
  for (const ws of ['Stationary', 'Doppler']) {
    await h.menu('Workspace', ws);
    const r = await h.ev(() => new Promise((res) => {
      const v = RT.app.mainR2d, seen = { contour: 0, overlay: 0 };
      const c = v.drawFarFieldContour, o = v.drawBeamOverlay;
      v.drawFarFieldContour = function (...a) { seen.contour++; return c.apply(this, a); };
      v.drawBeamOverlay = function (...a) { seen.overlay++; return o.apply(this, a); };
      setTimeout(() => { v.drawFarFieldContour = c; v.drawBeamOverlay = o; res({ ...seen, wanted: RT.app.beamWanted, added: (RT.app.addViewport('beam'), RT.app.viewports.length) }); }, 300);
    }));
    assert.deepEqual(r, { contour: 0, overlay: 0, wanted: false, added: 0 }, ws);
  }
}));

test('each workspace keeps its own extra viewports, across switches and a reload', () => withPage(async (page, h) => {
  const vps = () => h.ev(() => RT.app.viewports.map((v) => v.type));
  await h.menu('View', 'Add viewport', '2D view');
  assert.deepEqual(await vps(), ['2d']);
  await h.menu('Workspace', 'Doppler');
  assert.deepEqual(await vps(), [], 'Stationary viewport shown in Doppler');
  await h.menu('Workspace', 'Far field');
  assert.deepEqual(await vps(), ['beam'], 'Far field opens with its beam pattern');
  await h.menu('Workspace', 'Stationary');
  assert.deepEqual(await vps(), ['2d'], 'Stationary viewport not restored');
  assert.equal(await page.locator('#views .view.extra').count(), 1, 'stray panes left in the page');
  await h.ev(() => RT.app.save());
  await page.reload();
  await page.waitForFunction(() => window.RT && RT.app && RT.app.sim);
  assert.deepEqual(await vps(), ['2d']);
  await h.menu('Workspace', 'Far field');
  assert.deepEqual(await vps(), ['beam']);
}));

test('an older save (one viewport list) gives it to the open workspace, without a beam pattern outside Far field', () => withPage(async (page, h) => {
  await h.ev(() => {
    const s = JSON.parse(RT.app.snapshot());
    for (const k of Object.keys(s.spaces)) delete s.spaces[k].viewports;
    s.ws = 'tank';
    s.viewports = ['beam', '2d'];
    RT.app.noSave = true;
    localStorage.setItem('rt.scene', JSON.stringify(s));
  });
  await page.reload();
  await page.waitForFunction(() => window.RT && RT.app && RT.app.sim);
  assert.deepEqual(await h.ev(() => RT.app.viewports.map((v) => v.type)), ['2d']);
}));
