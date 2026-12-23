// The beam-pattern contour follows the tank while it is resized, and its
// writing appears only in the Far-field workspace (reported 2026-12-23).
const { test, assert, near } = require('../lib/harness');
const { withPage } = require('../lib/browser');

const labels = (h) => h.ev(() => new Promise((res) => {
  const v = RT.app.mainR2d, seen = [], orig = v.label.bind(v);
  v.label = (t, ...rest) => { seen.push(t); return orig(t, ...rest); };
  setTimeout(() => { v.label = orig; res(seen); }, 250);
}));

test('the contour follows the tank: size boxes, and live while a grip is dragged', () => withPage(async (page, h) => {
  await h.menu('Workspace', 'Far field');
  const rect = () => h.ev(() => { const v = RT.app.mainR2d, r = v.farFieldContourRect(), K = RT.const; return { w: (r.x1 - r.x0) / v.scale, h: (r.y1 - r.y0) / v.scale, inset: 2 * (K.SPONGE + 4) + 1 }; });
  for (const W of [500, 1000]) {
    await page.fill('#tankW', String(W)); await page.press('#tankW', 'Enter');
    const r = await rect();
    near(r.w, W - r.inset, 0.01, `contour width at W = ${W}`);
  }
  await page.fill('#tankW', '600'); await page.press('#tankW', 'Enter');
  await h.ev(() => RT.app.setTool('select'));
  const g = await h.ev(() => { const v = RT.app.mainR2d, b = v.canvas.getBoundingClientRect(); return [b.left + v.ox + RT.app.sim.W * v.scale + 7, b.top + v.oy + (RT.app.sim.H * v.scale) / 2, v.scale]; });
  await page.mouse.move(g[0], g[1]); await page.mouse.down();
  await page.mouse.move(g[0] + 150, g[1], { steps: 10 });
  const preview = await h.ev(() => RT.app.tankDrag.W);
  const mid = await rect();
  near(mid.w, preview - mid.inset, 0.01, 'contour width during the drag');
  assert.ok(preview > 600, 'drag did not grow the tank');
  await page.mouse.up();
  near((await rect()).w, (await h.ev(() => RT.app.sim.W)) - mid.inset, 0.01, 'after the drag');
}));

test('"beam pattern measured on this line" is written only in the Far-field workspace', () => withPage(async (page, h) => {
  await h.menu('Workspace', 'Far field');
  assert.ok((await labels(h)).includes('beam pattern measured on this line'), 'missing in Far field');
  for (const ws of ['Stationary', 'Doppler']) {
    await h.menu('Workspace', ws);
    await h.menu('View', 'Add viewport', 'Beam pattern'); // the line still shows here, without words
    const seen = await labels(h);
    assert.ok(!seen.includes('beam pattern measured on this line'), `written in ${ws}`);
    await h.menu('View', 'Close extra viewports');
  }
  await h.menu('Workspace', 'Stationary');
  await h.menu('View', 'Beam pattern on the tank');
  await page.click('[data-edges="reflect"]');
  assert.ok(!(await labels(h)).includes('beam pattern needs absorbing edges'), 'edge note outside Far field');
}));
