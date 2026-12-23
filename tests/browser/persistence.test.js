// Page state, saved presets (browser and file) and Restore defaults.
const { test, assert } = require('../lib/harness');
const { withPage } = require('../lib/browser');
const fs = require('fs');
const os = require('os');
const path = require('path');

const fingerprint = (h) => h.ev(() => ({
  ws: RT.app.ws, tank: [RT.app.sim.W, RT.app.sim.H], c: RT.const.C_CELLS, edges: RT.app.sim.edges, grid: { ...RT.app.grid },
  objs: RT.app.objects.map((o) => [o.type, o.name, Math.round(o.x), Math.round(o.y), o.material || '', o.reflect ?? '', o.shape || '', o.elements ?? '']),
}));

test('a reload brings back every workspace, its objects and the settings', () => withPage(async (page, h) => {
  await h.ev(() => {
    const A = RT.app;
    A.setWorkspace('farfield'); A.loadPreset('ff-multipath');
    A.setWorkspace('doppler'); A.loadPreset('doppler-mirror');
    A.setWorkspace('tank'); A.clearAll();
    A.add(RT.objects.create('line', 200, 100, { material: 'partial', reflect: 0 }));
    A.add(RT.objects.create('curvesrc', 80, 60, { shape: 'circle', r: 30, elements: 12 }));
    A.setWaveSpeed(450); A.setEdges('reflect'); A.toggleGrid('snap');
    A.save();
  });
  const before = await fingerprint(h);
  const perWs = {};
  for (const ws of ['farfield', 'doppler']) perWs[ws] = await h.ev((w) => { RT.app.setWorkspace(w); return RT.app.objects.map((o) => o.type + o.name); }, ws);
  await h.ev(() => { RT.app.setWorkspace('tank'); RT.app.save(); });
  await page.reload();
  await page.waitForFunction(() => window.RT && RT.app && RT.app.sim);
  assert.deepEqual(await fingerprint(h), before);
  for (const ws of ['farfield', 'doppler']) assert.deepEqual(await h.ev((w) => { RT.app.setWorkspace(w); return RT.app.objects.map((o) => o.type + o.name); }, ws), perWs[ws], ws);
}));

test('save a preset in the browser, load it back, delete it', () => withPage(async (page, h) => {
  await h.ev(() => { RT.app.loadPreset('lens'); });
  const want = await fingerprint(h);
  await h.menu('File', 'Save preset');
  await page.fill('#presetName', 'my lens');
  await page.click('#presetSave');
  await h.ev(() => RT.app.loadPreset('two-sources'));
  await h.menu('File', 'Load preset', 'my lens');
  assert.deepEqual((await fingerprint(h)).objs, want.objs);
  await h.menu('File', 'Delete saved preset', 'my lens');
  assert.equal(await h.ev(() => RT.app.userPresets().length), 0);
}));

test('download a preset file and load it from the file', () => withPage(async (page, h) => {
  await h.menu('Workspace', 'Far field');
  await h.ev(() => RT.app.loadPreset('ff-chirp'));
  const want = await fingerprint(h);
  await h.menu('File', 'Save preset');
  await page.fill('#presetName', 'chirp test');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#presetDownload')]);
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'rt-')), 'p.rtpreset.json');
  await dl.saveAs(file);
  await page.keyboard.press('Escape');
  await h.menu('Workspace', 'Stationary');
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), h.menu('File', 'Load preset', 'From file')]);
  await chooser.setFiles(file);
  await page.waitForFunction(() => RT.app.ws === 'farfield');
  assert.deepEqual((await fingerprint(h)).objs, want.objs);
}));

test('a file that is not a preset is refused with a message', () => withPage(async (page, h) => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'rt-')), 'bad.json');
  fs.writeFileSync(file, '{"hello": 1}');
  const before = await fingerprint(h);
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), h.menu('File', 'Load preset', 'From file')]);
  await chooser.setFiles(file);
  await page.waitForSelector('#dlgConfirm[open]');
  await page.keyboard.press('Escape');
  assert.deepEqual(await fingerprint(h), before);
}));

test('Restore defaults asks first, then resets the scene but keeps the theme', () => withPage(async (page, h) => {
  await h.ev(() => { RT.app.setTheme('ivory'); RT.app.clearAll(); RT.app.setWaveSpeed(700); RT.app.save(); });
  await h.menu('File', 'Restore defaults');
  await page.click('#dlgConfirm [data-close]'); // cancel: nothing changes
  assert.equal(await h.ev(() => RT.app.objects.length), 0);
  await h.menu('File', 'Restore defaults');
  await Promise.all([page.waitForNavigation(), page.click('#dlgConfirmOk')]);
  await page.waitForFunction(() => window.RT && RT.app && RT.app.sim);
  assert.equal(await h.ev(() => RT.themeName), 'ivory');
  assert.equal(await h.ev(() => RT.const.C_CELLS), 300);
  assert.ok(await h.ev(() => RT.app.objects.length) > 0);
}));
