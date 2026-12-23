// The menu bar: every menu opens, keyboard use, check marks follow state, tooltips.
const { test, assert } = require('../lib/harness');
const { withPage } = require('../lib/browser');

test('every top-level menu opens with items and closes with Esc', () => withPage(async (page, h) => {
  const labels = await page.$$eval('.menu-btn', (bs) => bs.map((b) => b.textContent));
  assert.deepEqual(labels, ['File', 'Edit', 'View', 'Create', 'Workspace', 'Preferences', 'Help']);
  for (const l of labels) {
    await page.click(`.menu-btn:text-is("${l}")`);
    assert.ok(await page.locator('.menu-pop .mi').count() > 0, `${l} is empty`);
    await page.keyboard.press('Escape');
    assert.equal(await h.ev(() => RT.app.menubar.isOpen), false, `${l} did not close`);
  }
}));

test('every submenu opens (Create, File › Load preset, Preferences › Theme)', () => withPage(async (page, h) => {
  for (const [top, sub] of [['Create', 'Sources'], ['Create', 'Detectors'], ['Create', 'Obstacles'], ['File', 'Load preset'], ['Preferences', 'Theme']]) {
    await page.click(`.menu-btn:text-is("${top}")`);
    await page.locator('.menu-pop .mi', { hasText: sub }).first().hover();
    await page.waitForSelector('.menu-pop >> nth=1');
    assert.ok(await page.locator('.menu-pop').nth(1).locator('.mi').count() > 0, `${top} › ${sub}`);
    await page.keyboard.press('Escape');
  }
}));

test('keyboard: arrows move through menus, Enter picks', () => withPage(async (page, h) => {
  await page.focus('.menu-btn[data-menu="edit"]');
  await page.keyboard.press('Enter');      // opens Edit, focus on the first item
  await page.keyboard.press('ArrowDown');  // Box select
  await page.keyboard.press('Enter');
  assert.equal(await h.ev(() => RT.app.tool), 'boxsel');
}));

test('Create menu picks every tool of the current workspace', () => withPage(async (page, h) => {
  const items = [
    ['Sources', 'Point', 'point'], ['Sources', 'Line (plane wave)', 'linesrc'], ['Sources', 'Linear array', 'array'],
    ['Sources', 'Parabolic headlight', 'headlight'], ['Sources', 'Laser', 'laser'],
    ['Detectors', 'Receiver array', 'rxarray'],
    ['Obstacles', 'Parabola', 'parabola'], ['Obstacles', 'Box', 'box'], ['Obstacles', 'Lens', 'lens'], ['Obstacles', 'Freehand', 'freeform'],
  ];
  for (const [g, label, tool] of items) {
    await h.menu('Create', g, label);
    assert.equal(await h.ev(() => RT.app.tool), tool, label);
  }
  await h.menu('Create', 'Sources', 'On a curve', 'Pen');
  assert.deepEqual(await h.ev(() => [RT.app.tool, RT.app.curveShape]), ['curvesrc', 'pen']);
}));

test('check marks follow the state (workspace, view, gridlines)', () => withPage(async (page, h) => {
  const checked = async (top, label) => {
    await page.click(`.menu-btn:text-is("${top}")`);
    const item = page.locator('.menu-pop .mi', { hasText: label }).first();
    const on = (await item.getAttribute('aria-checked')) === 'true';
    await page.keyboard.press('Escape');
    return on;
  };
  await h.menu('Workspace', 'Far field');
  assert.equal(await checked('Workspace', 'Far field'), true);
  assert.equal(await checked('Workspace', 'Stationary'), false);
  await h.menu('View', 'Split');
  assert.equal(await checked('View', 'Split'), true);
  const g = await h.ev(() => RT.app.grid.show);
  await h.menu('View', 'Gridlines');
  assert.equal(await h.ev(() => RT.app.grid.show), !g);
  assert.equal(await checked('View', 'Gridlines'), !g);
}));

test('ribbon icons show their name in a floating label', () => withPage(async (page, h) => {
  const ids = await page.$$eval('#ribbon [data-tip]', (els) => els.filter((e) => e.offsetParent).map((e) => e.id || e.dataset.tip));
  assert.ok(ids.length >= 10, `only ${ids.length} ribbon items with tips`);
  await page.hover('#snapMove');
  await page.waitForSelector('#tip:not([hidden])', { timeout: 3000 });
  assert.ok((await page.textContent('#tip')).length > 2);
}));

test('Help › Keyboard shortcuts and ? open the shortcuts dialog', () => withPage(async (page, h) => {
  await h.menu('Help', 'Keyboard shortcuts');
  assert.equal(await page.isVisible('#dlgShortcuts'), true);
  await page.keyboard.press('Escape');
  await page.click('#c2d', { position: { x: 5, y: 5 } }).catch(() => {});
  await page.keyboard.press('?');
  assert.equal(await page.isVisible('#dlgShortcuts'), true);
}));
