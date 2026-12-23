// Bugs found and fixed in earlier rounds, kept fixed. (Closed freehand loops,
// curve-array steering direction and the far-field sampling bug are covered
// in unit/paths, physics/farfield and unit/farfield.)
const { test, assert } = require('../lib/harness');
const { withPage } = require('../lib/browser');

test('Esc closes an open menu even when focus is elsewhere', () => withPage(async (page, h) => {
  await page.click('.menu-btn:text-is("View")');
  await h.ev(() => document.activeElement && document.activeElement.blur());
  await page.keyboard.press('Escape');
  assert.equal(await h.ev(() => RT.app.menubar.isOpen), false);
}));

test('the waveform panel names every source kind (no "undefined drive")', () => withPage(async (page, h) => {
  const texts = await h.ev(async () => {
    const A = RT.app, seen = [];
    A.clearAll();
    for (const t of ['point', 'array', 'linesrc', 'headlight', 'laser', 'curvesrc']) A.add(RT.objects.create(t, 60 + 50 * A.objects.length, 120));
    const ctx = A.scope.ctx, orig = ctx.fillText.bind(ctx);
    ctx.fillText = (s, ...rest) => { seen.push(String(s)); return orig(s, ...rest); };
    await new Promise((r) => setTimeout(r, 200));
    ctx.fillText = orig;
    return seen;
  });
  assert.ok(texts.some((s) => s.includes('curve array drive')), 'no curve array lane');
  assert.deepEqual(texts.filter((s) => s.includes('undefined')), []);
}));

test('a closed freehand Doppler path is kept (it was thrown away)', () => withPage(async (page, h) => {
  await h.menu('Workspace', 'Doppler');
  await h.ev(() => RT.app.clearAll());
  await page.click('#tools [data-tool="free"]');
  const c = [300, 160], r = 60;
  await page.mouse.move(...(await h.at(c[0] + r, c[1]))); await page.mouse.down();
  for (let k = 1; k <= 48; k++) { const t = (2 * Math.PI * k) / 48; await page.mouse.move(...(await h.at(c[0] + r * Math.cos(t), c[1] + r * Math.sin(t)))); }
  await page.mouse.up();
  assert.equal(await h.ev(() => RT.app.objects.filter((o) => o.type === 'path').length), 1);
}));

test('2D labels stay inside the view', () => withPage(async (page, h) => {
  const out = await h.ev(async () => {
    const v = RT.app.mainR2d, bad = [], ctx = v.ctx, orig = ctx.fillText.bind(ctx);
    RT.app.clearAll();
    const o = RT.objects.create('box', RT.app.sim.W - 3, 3, { material: 'refractive' });
    RT.app.add(o); RT.app.select(o);
    ctx.fillText = (s, x, y, ...rest) => { const w = ctx.measureText(s).width; if (x < 0 || x + w > v.cssW + 1 || y < 0 || y > v.cssH + 1) bad.push(s); return orig(s, x, y, ...rest); };
    await new Promise((r) => setTimeout(r, 200));
    ctx.fillText = orig;
    return bad;
  });
  assert.deepEqual(out, []);
}));
