// Sources on a curve can be drawn with the pen from the Sources group.
const { test, assert } = require('../lib/harness');
const { withPage } = require('../lib/browser');

test('Sources › curve › Pen draws a pen curve of sources, snapped to the grid', () => withPage(async (page, h) => {
  await h.ev(() => { RT.app.clearAll(); if (!RT.app.grid.snap) RT.app.toggleGrid('snap'); });
  await page.click('.curve-shape[data-for="curvesrc"] [data-curve="pen"]');
  assert.deepEqual(await h.ev(() => [RT.app.tool, RT.app.curveShape]), ['curvesrc', 'pen']);
  for (const [x, y] of [[101, 52], [199, 148], [302, 61]]) {
    await page.mouse.click(...(await h.at(x, y)));
  }
  await page.keyboard.press('Enter');
  const o = await h.ev(() => {
    const s = RT.app.objects.find((q) => q.type === 'curvesrc');
    return s && { shape: s.shape, x: s.x, y: s.y, n: RT.paths.elementPoints(s).length, step: RT.app.grid.step };
  });
  assert.ok(o, 'no curve source created');
  assert.equal(o.shape, 'pen');
  assert.equal(o.n, 8);
  assert.equal(o.x % o.step, 0, 'start not on the grid'); assert.equal(o.y % o.step, 0, 'start not on the grid');
}));

test('the Detectors curve row picks receivers on a curve', () => withPage(async (page, h) => {
  await page.click('.curve-shape[data-for="curverx"] [data-curve="circle"]');
  assert.deepEqual(await h.ev(() => [RT.app.tool, RT.app.curveShape]), ['curverx', 'circle']);
}));
