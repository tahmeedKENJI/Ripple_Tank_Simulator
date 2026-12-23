// The Far-field workspace in the page: the live beam pattern matches theory.
const { test, assert, near, note } = require('../lib/harness');
const { withPage } = require('../lib/browser');

test('live beam pattern of the 8-source preset settles to a 12.7° main lobe', () => withPage(async (page, h) => {
  await h.menu('Workspace', 'Far field');
  await h.ev(() => RT.app.loadPreset('ff-array'));
  const L = await h.ev(async () => {
    const A = RT.app;
    A.setRunning(false);
    for (let i = 0; i < 400 && !A.farfield.settled(A.sim); i++) { A.advance(10); if (i % 20 === 0) await new Promise((r) => setTimeout(r, 0)); }
    A.advance(200);
    return { ...RT.farfieldLobe(A.farfield.pattern(720)), settled: A.farfield.settled(A.sim) };
  });
  note(`peak ${L.peak.toFixed(1)}°, width ${L.width.toFixed(1)}°`);
  assert.equal(L.settled, true);
  near(L.width, 12.7, 1.0, 'width');
}), { timeout: 300000 });

test('beam pattern on the tank and the measurement contour draw without errors', () => withPage(async (page, h) => {
  await h.menu('Workspace', 'Far field');
  await h.menu('View', 'Beam pattern on the tank');
  assert.equal(await h.ev(() => RT.app.beam.overlay), true);
  await h.frames(30);
  await page.click('[data-edges="reflect"]');
  await h.frames(5); // contour reports that it needs absorbing edges
}));
