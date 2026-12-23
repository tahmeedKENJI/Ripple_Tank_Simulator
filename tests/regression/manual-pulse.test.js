// Pulses: Automatic or Manual; in manual mode, Send pulse fires one pulse
// (requested 2026-12-23).
const { test, assert } = require('../lib/harness');
const { withPage } = require('../lib/browser');

const loudness = (h) => h.ev(() => { let m = 0; const p = RT.app.sim.p; for (let i = 0; i < p.length; i += 7) m = Math.max(m, Math.abs(p[i])); return m; });

test('Pulses: Manual hides Repeat, shows Send pulse, and each click sends one pulse', () => withPage(async (page, h) => {
  await h.ev(() => { const A = RT.app; A.clearAll(); const s = RT.objects.create('point', 200, 125); A.add(s); A.select(s); A.resetWaves(); A.setRunning(true); });
  await page.selectOption('#inspector select[data-key="wave"]', 'pulse');
  assert.equal(await page.isVisible('#inspector select[data-key="pulseMode"]'), true, 'no Pulses setting');
  assert.equal(await page.isVisible('#inspector [data-row="repeat"]'), true);
  assert.equal(await page.isVisible('#inspector [data-action="sendPulse"]'), false);
  await page.selectOption('#inspector select[data-key="pulseMode"]', 'manual');
  assert.equal(await page.isVisible('#inspector [data-row="repeat"]'), false, 'Repeat still shown');
  assert.equal(await page.isVisible('#inspector [data-action="sendPulse"]'), true, 'no Send pulse button');
  await h.ev(() => RT.app.resetWaves());
  await h.frames(40);
  assert.equal(await loudness(h), 0, 'waves without a trigger');
  await page.click('#inspector [data-action="sendPulse"]');
  await h.frames(20);
  assert.ok(await loudness(h) > 1e-3, 'Send pulse did nothing');
  // The pulse leaves the 400 × 250 tank (absorbing edges) and the water settles: no repeat.
  await h.ev(() => RT.app.advance(1200));
  const quiet = await loudness(h);
  assert.ok(quiet < 2e-3, `still loud after the pulse left (${quiet})`);
  await page.click('#inspector [data-action="sendPulse"]');
  await h.frames(20);
  assert.ok(await loudness(h) > 1e-3, 'second pulse did nothing');
  // Reset waves forgets pending pulses; the setting survives a reload.
  await h.ev(() => { RT.app.resetWaves(); RT.app.save(); });
  await page.reload();
  await page.waitForFunction(() => window.RT && RT.app && RT.app.sim);
  assert.deepEqual(await h.ev(() => [RT.app.objects[0].wave, RT.app.objects[0].pulseMode]), ['pulse', 'manual']);
  await h.frames(30);
  assert.equal(await loudness(h), 0, 'reloaded page made waves without a trigger');
}));

test('Send pulse works for arrays and curve arrays, and while paused it waits for Play', () => withPage(async (page, h) => {
  for (const type of ['array', 'curvesrc']) {
    await h.ev((t) => { const A = RT.app; A.clearAll(); const s = RT.objects.create(t, 150, 80, { wave: 'pulse', pulseMode: 'manual' }); A.add(s); A.select(s); A.resetWaves(); A.setRunning(false); }, type);
    await page.click('#inspector [data-action="sendPulse"]');
    await h.frames(10);
    assert.equal(await loudness(h), 0, `${type}: fired while paused`);
    await h.ev(() => RT.app.setRunning(true));
    await h.frames(25);
    assert.ok(await loudness(h) > 1e-3, `${type}: no pulse after Play`);
  }
}));

test('Chirps too: Sweeps › Manual shows Send chirp, and each click sends one sweep', () => withPage(async (page, h) => {
  await h.ev(() => { const A = RT.app; A.clearAll(); const s = RT.objects.create('point', 200, 125); A.add(s); A.select(s); A.resetWaves(); A.setRunning(true); });
  await page.selectOption('#inspector select[data-key="wave"]', 'chirp');
  assert.ok((await page.textContent('#inspector [data-row="pulseMode"]')).includes('Sweeps'), 'no Sweeps setting');
  await page.selectOption('#inspector select[data-key="pulseMode"]', 'manual');
  assert.equal(await page.isVisible('#inspector [data-row="repeat"]'), false, 'Repeat still shown');
  assert.equal((await page.textContent('#inspector [data-action="sendPulse"]')).trim(), 'Send chirp');
  await h.ev(() => RT.app.resetWaves());
  await h.frames(40);
  assert.equal(await loudness(h), 0, 'waves without a trigger');
  await page.click('#inspector [data-action="sendPulse"]');
  await h.frames(20);
  assert.ok(await loudness(h) > 1e-3, 'Send chirp did nothing');
  await h.ev(() => RT.app.advance(1500)); // sweep (0.5 s) over and gone from the 400 × 250 tank
  assert.ok(await loudness(h) < 2e-3, 'chirp repeated');
}));
