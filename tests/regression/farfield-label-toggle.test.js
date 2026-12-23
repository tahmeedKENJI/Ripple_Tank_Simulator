// A source's "Far-field label" checkbox hides the far-field circle's writing
// (requested 2026-12-23: the label stayed attached to the source).
const { test, assert } = require('../lib/harness');
const { withPage } = require('../lib/browser');

const farLabels = (h) => h.ev(() => new Promise((res) => {
  const v = RT.app.mainR2d, seen = [], orig = v.label.bind(v);
  v.label = (t, ...rest) => { seen.push(t); return orig(t, ...rest); };
  setTimeout(() => { v.label = orig; res(seen.filter((t) => t.startsWith('far field of'))); }, 250);
}));

test('the Far-field label checkbox hides and shows the writing, selected or not, and survives a reload', () => withPage(async (page, h) => {
  await h.menu('Workspace', 'Far field');
  await h.ev(() => { const A = RT.app; A.clearAll(); const s = RT.objects.create('array', 450, 350, { freq: 25 }); A.add(s); A.select(s); });
  const box = '#inspector [data-check="farLabel"]';
  assert.equal(await page.isVisible(box), true, 'checkbox not shown');
  assert.equal(await page.isChecked(box), true, 'on by default');
  assert.ok((await farLabels(h)).length > 0, 'label missing while on');
  const periods = await h.ev(() => RT.app.farfield.count);
  await page.click(box);
  assert.equal(await h.ev(() => RT.app.selected.farLabel), false);
  assert.deepEqual(await farLabels(h), [], 'label still drawn (selected)');
  assert.ok(await h.ev(() => RT.app.farfield.count) >= periods, 'toggling restarted the beam average');
  await h.ev(() => RT.app.select(null));
  assert.deepEqual(await farLabels(h), [], 'label still drawn (scene)');
  // The circle itself stays.
  assert.ok(await h.ev(() => !!RT.app.mainR2d.farFieldInfo()), 'circle gone');
  await h.ev(() => RT.app.save());
  await page.reload();
  await page.waitForFunction(() => window.RT && RT.app && RT.app.sim);
  assert.equal(await h.ev(() => RT.app.objects[0].farLabel), false, 'not saved');
  assert.deepEqual(await farLabels(h), []);
  await h.ev(() => RT.app.select(RT.app.objects[0]));
  await page.click(box);
  assert.ok((await farLabels(h)).length > 0, 'label not back');
}));

test('the checkbox shows only where the far-field marks are drawn', () => withPage(async (page, h) => {
  await h.ev(() => { const A = RT.app; const s = A.objects.find((o) => o.kind === 'source'); A.select(s); });
  const box = '#inspector [data-check="farLabel"]';
  assert.equal(await page.isVisible(box), false, 'shown in Stationary without a beam pattern');
  await h.menu('View', 'Add viewport', 'Beam pattern');
  assert.equal(await page.isVisible(box), true, 'hidden while a beam pattern is shown');
  await h.menu('View', 'Close extra viewports');
  assert.equal(await page.isVisible(box), false);
}));
