// The ribbon: grid, snapping, wave speed, playback, edges, tank size.
const { test, assert } = require('../lib/harness');
const { withPage } = require('../lib/browser');

test('grid buttons toggle and report their state', () => withPage(async (page, h) => {
  for (const [id, key] of [['#gridShow', 'show'], ['#snapMove', 'snap'], ['#snapRot', 'snapRot']]) {
    const was = await h.ev((k) => RT.app.grid[k], key);
    await page.click(id);
    assert.equal(await h.ev((k) => RT.app.grid[k], key), !was, id);
    assert.equal(await page.getAttribute(id, 'aria-pressed'), String(!was), `${id} aria-pressed`);
  }
}));

test('grid spacing and rotation step boxes', () => withPage(async (page, h) => {
  await page.fill('#gridStep', '25'); await page.press('#gridStep', 'Enter');
  assert.equal(await h.ev(() => RT.app.grid.step), 25);
}));

test('wave speed box changes the solver speed, clamped to its range', () => withPage(async (page, h) => {
  for (const [typed, want] of [['600', 600], ['5', 50], ['5000', 1000], ['300', 300]]) {
    await page.fill('#waveSpeedNum', typed); await page.press('#waveSpeedNum', 'Enter');
    assert.equal(await h.ev(() => RT.const.C_CELLS), want, `typed ${typed}`);
  }
}));

test('play / pause, single step, reset waves, clear', () => withPage(async (page, h) => {
  await page.click('#btnPlay');
  const paused = await h.ev(() => !RT.app.running);
  if (!paused) await page.click('#btnPlay');
  assert.equal(await h.ev(() => RT.app.running), false);
  const t0 = await h.ev(() => RT.app.sim.time);
  await page.click('#btnStep');
  assert.ok(await h.ev(() => RT.app.sim.time) > t0, 'step did nothing');
  await page.click('#btnResetWaves');
  assert.equal(await h.ev(() => RT.app.sim.time), 0);
  await page.click('#btnClear');
  if (await page.isVisible('#dlgConfirm')) await page.click('#dlgConfirmOk');
  assert.equal(await h.ev(() => RT.app.objects.length), 0);
}));

test('edges: absorbing and reflecting', () => withPage(async (page, h) => {
  await page.click('[data-edges="reflect"]');
  assert.equal(await h.ev(() => RT.app.sim.edges), 'reflect');
  await page.click('[data-edges="absorb"]');
  assert.equal(await h.ev(() => RT.app.sim.edges), 'absorb');
}));

test('tank size boxes resize the tank, clamped to the limits', () => withPage(async (page, h) => {
  await page.fill('#tankW', '640'); await page.press('#tankW', 'Enter');
  await page.fill('#tankH', '20'); await page.press('#tankH', 'Enter');
  const [W, H, min] = await h.ev(() => [RT.app.sim.W, RT.app.sim.H, RT.const.TANK_MIN]);
  assert.equal(W, 640);
  assert.equal(H, min[1]);
}));
