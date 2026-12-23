// Drawing every object with the mouse, the edit tools and keyboard shortcuts.
const { test, assert } = require('../lib/harness');
const { withPage } = require('../lib/browser');

const count = (h, type) => h.ev((t) => RT.app.objects.filter((o) => o.type === t).length, type);
async function drag(page, a, b, steps = 12) {
  await page.mouse.move(...a); await page.mouse.down();
  await page.mouse.move(...b, { steps }); await page.mouse.up();
}

test('click-to-place tools from the tools panel create their object', () => withPage(async (page, h) => {
  await h.ev(() => RT.app.clearAll());
  const tools = ['point', 'linesrc', 'array', 'headlight', 'laser', 'receiver', 'rxarray', 'line', 'parabola', 'box', 'circle', 'lens'];
  let x = 40;
  for (const t of tools) {
    await page.click(`#tools [data-tool="${t}"]`);
    await page.mouse.click(...(await h.at(x, 125)));
    x += 28;
    assert.equal(await count(h, t), 1, t);
    assert.equal(await h.ev(() => RT.app.tool), 'select', `${t}: tool should drop back to select`);
  }
}));

test('every obstacle material can be chosen and drawn', () => withPage(async (page, h) => {
  await h.ev(() => RT.app.clearAll());
  for (const m of ['reflective', 'opaque', 'refractive', 'partial']) {
    await page.selectOption('#material', m);
    await page.click('#tools [data-tool="box"]');
    await page.mouse.click(...(await h.at(60 + 80 * ['reflective', 'opaque', 'refractive', 'partial'].indexOf(m), 120)));
  }
  assert.deepEqual(await h.ev(() => RT.app.objects.map((o) => o.material)), ['reflective', 'opaque', 'refractive', 'partial']);
}));

test('curve arrays: line, circle, free draw and pen, for sources and receivers', () => withPage(async (page, h) => {
  await h.ev(() => RT.app.clearAll());
  for (const [tgt, type] of [['curvesrc', 'curvesrc'], ['curverx', 'curverx']]) {
    const y = tgt === 'curvesrc' ? 60 : 170;
    await page.click(`.curve-shape[data-for="${tgt}"] [data-curve="line"]`);
    await drag(page, await h.at(30, y), await h.at(90, y));
    await page.click(`.curve-shape[data-for="${tgt}"] [data-curve="circle"]`);
    await drag(page, await h.at(150, y), await h.at(175, y));
    await page.click(`.curve-shape[data-for="${tgt}"] [data-curve="free"]`);
    await page.mouse.move(...(await h.at(220, y))); await page.mouse.down();
    for (let k = 1; k <= 20; k++) await page.mouse.move(...(await h.at(220 + 3 * k, y + 10 * Math.sin(k / 3))));
    await page.mouse.up();
    await page.click(`.curve-shape[data-for="${tgt}"] [data-curve="pen"]`);
    for (const [px, py] of [[300, y], [330, y + 20], [360, y]]) await page.mouse.click(...(await h.at(px, py)));
    await page.keyboard.press('Enter');
    const shapes = await h.ev((t) => RT.app.objects.filter((o) => o.type === t).map((o) => o.shape), type);
    assert.deepEqual(shapes, ['line', 'circle', 'free', 'pen'], type);
  }
}));

test('freehand obstacle: an open stroke stays open, a stroke back to the start closes and fills', () => withPage(async (page, h) => {
  await h.ev(() => RT.app.clearAll());
  await page.click('#tools [data-tool="freeform"]');
  await page.mouse.move(...(await h.at(40, 60))); await page.mouse.down();
  for (let k = 1; k <= 20; k++) await page.mouse.move(...(await h.at(40 + 5 * k, 60 + 2 * k)));
  await page.mouse.up();
  await page.click('#tools [data-tool="freeform"]');
  const c = [250, 130], r = 40;
  await page.mouse.move(...(await h.at(c[0] + r, c[1]))); await page.mouse.down();
  for (let k = 1; k <= 40; k++) { const t = (2 * Math.PI * k) / 40; await page.mouse.move(...(await h.at(c[0] + r * Math.cos(t), c[1] + r * Math.sin(t)))); }
  await page.mouse.up();
  const f = await h.ev(() => RT.app.objects.filter((o) => o.type === 'freeform').map((o) => !!o.closed));
  assert.deepEqual(f, [false, true]);
}));

test('Doppler paths: line, circle, pen and free draw, then carry a source and run', () => withPage(async (page, h) => {
  await h.menu('Workspace', 'Doppler');
  await h.ev(() => RT.app.clearAll());
  await page.click('#tools [data-tool="dline"]');
  await drag(page, await h.at(60, 60), await h.at(250, 60));
  await page.click('#tools [data-tool="dcircle"]');
  await drag(page, await h.at(400, 150), await h.at(450, 150));
  await page.click('#tools [data-tool="pen"]');
  for (const [px, py] of [[60, 200], [150, 250], [250, 200]]) await page.mouse.click(...(await h.at(px, py)));
  await page.keyboard.press('Enter');
  await page.click('#tools [data-tool="free"]');
  await page.mouse.move(...(await h.at(300, 260))); await page.mouse.down();
  for (let k = 1; k <= 20; k++) await page.mouse.move(...(await h.at(300 + 6 * k, 260 + 15 * Math.sin(k / 4))));
  await page.mouse.up();
  assert.deepEqual(await h.ev(() => RT.app.objects.map((o) => o.shape)), ['line', 'circle', 'pen', 'free']);
  const moved = await h.ev(async () => {
    const A = RT.app;
    for (const o of A.objects) { o.carries = 'source'; RT.objects.syncPathKind && RT.objects.syncPathKind(o); A.objectChanged(o); }
    const before = A.objects.map((o) => RT.paths.pos(o).join());
    A.setRunning(true);
    await new Promise((r) => setTimeout(r, 500));
    return A.objects.map((o, i) => RT.paths.pos(o).join() !== before[i]);
  });
  assert.deepEqual(moved, [true, true, true, true]);
}));

test('edit tools: select all, box select, lasso, duplicate, delete tool and Delete key', () => withPage(async (page, h) => {
  await h.ev(() => {
    const A = RT.app;
    A.clearAll();
    for (const [x, y] of [[50, 50], [100, 50], [300, 200], [350, 200]]) A.add(RT.objects.create('point', x, y));
    A.select(null);
  });
  await h.menu('Edit', 'Select all');
  assert.equal(await h.ev(() => RT.app.selection.length), 4);
  await page.click('#tools [data-tool="boxsel"]');
  await drag(page, await h.at(30, 30), await h.at(120, 70));
  assert.equal(await h.ev(() => RT.app.selection.length), 2, 'box select');
  await page.click('#tools [data-tool="lasso"]');
  const ring = [[280, 180], [370, 180], [370, 220], [280, 220], [280, 180]];
  await page.mouse.move(...(await h.at(...ring[0]))); await page.mouse.down();
  for (const p of ring.slice(1)) await page.mouse.move(...(await h.at(...p)), { steps: 5 });
  await page.mouse.up();
  assert.equal(await h.ev(() => RT.app.selection.length), 2, 'lasso');
  await page.keyboard.press('Control+d');
  assert.equal(await h.ev(() => RT.app.objects.length), 6, 'duplicate');
  await page.keyboard.press('Delete');
  assert.equal(await h.ev(() => RT.app.objects.length), 4, 'Delete key');
  await page.click('#tools [data-tool="delete"]');
  await page.mouse.click(...(await h.at(50, 50)));
  assert.equal(await h.ev(() => RT.app.objects.length), 3, 'delete tool');
}));

test('keyboard shortcuts pick tools in each workspace', () => withPage(async (page, h) => {
  const common = { v: 'select', m: 'boxsel', o: 'lasso', d: 'delete', p: 'point', w: 'linesrc', a: 'array', h: 'headlight', k: 'laser', i: 'curvesrc', r: 'receiver', y: 'rxarray', t: 'curverx', b: 'parabola', x: 'box', n: 'lens', u: 'freeform' };
  const byWs = {
    Stationary: { ...common, l: 'line', c: 'circle' },
    Doppler: { ...common, l: 'dline', c: 'dcircle', g: 'pen', f: 'free', 'Shift+L': 'line', 'Shift+C': 'circle' },
    'Far field': { ...common, l: 'line', c: 'circle' },
  };
  for (const [ws, keys] of Object.entries(byWs)) {
    await h.menu('Workspace', ws);
    for (const [k, tool] of Object.entries(keys)) {
      await page.keyboard.press(k);
      assert.equal(await h.ev(() => RT.app.tool), tool, `${ws}: ${k}`);
      await page.keyboard.press('Escape');
    }
  }
}));

test('dragging moves an object and snaps it to the grid', () => withPage(async (page, h) => {
  await h.ev(() => { const A = RT.app; A.clearAll(); A.add(RT.objects.create('point', 100, 100)); A.select(null); if (!A.grid.snap) A.toggleGrid('snap'); });
  await drag(page, await h.at(100, 100), await h.at(163, 137));
  const [x, y, step] = await h.ev(() => [RT.app.objects[0].x, RT.app.objects[0].y, RT.app.grid.step]);
  assert.equal(x % step, 0); assert.equal(y % step, 0);
  assert.ok(Math.abs(x - 163) <= step && Math.abs(y - 137) <= step, `ended at ${x}, ${y}`);
}));
