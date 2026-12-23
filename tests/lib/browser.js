// Browser tests: one Chromium for the whole run, a fresh context (empty
// localStorage) per test. The page is opened from file://, exactly as a
// user opens index.html. Every test fails if the page throws, logs an
// error, or the animation loop caught one (app.lastError).
const path = require('path');
const { pathToFileURL } = require('url');
const { assert } = require('./harness');

const URL = pathToFileURL(path.resolve(__dirname, '..', '..', 'index.html')).href;
let browser = null;

async function launch() {
  if (browser) return browser;
  let pw;
  try { pw = require('playwright'); } catch (_) {
    throw new Error('Playwright is not installed: run "npm install" in tests/ (see tests/README.md)');
  }
  // Software WebGL so the 3D view works on machines without a GPU.
  browser = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  return browser;
}

async function close() { if (browser) { await browser.close(); browser = null; } }

/**
 * Run fn(page, h) in a fresh page. h has helpers:
 *   ev(fn, arg)        page.evaluate
 *   menu(...labels)    open a menu path and click the last item
 *   at(x, y, view?)    tank coordinates -> page pixel coordinates
 *   frames(n)          wait n animation frames
 *   errors             page errors and console errors so far
 */
async function withPage(fn, { width = 1500, height = 900, keepStorage = false, ctx: givenCtx } = {}) {
  const b = await launch();
  const ctx = givenCtx || await b.newContext({ viewport: { width, height }, acceptDownloads: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(`page error: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console error: ${m.text()}`); });
  await page.goto(URL);
  if (!keepStorage) { await page.evaluate(() => localStorage.clear()); await page.reload(); }
  await page.waitForFunction(() => window.RT && RT.app && RT.app.sim);
  const ev = (f, a) => page.evaluate(f, a);
  const frames = (n = 2) => page.evaluate((k) => new Promise((res) => { let i = 0; const f = () => (++i >= k ? res() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
  const menu = async (...labels) => {
    await page.click(`.menu-btn:text-is("${labels[0]}")`);
    for (let i = 1; i < labels.length; i++) {
      const item = page.locator('.menu-pop').nth(i - 1).locator('.mi', { hasText: labels[i] }).first();
      if (i < labels.length - 1) { await item.hover(); await page.waitForSelector(`.menu-pop >> nth=${i}`); } else await item.click();
    }
  };
  const at = async (x, y, view = 'mainR2d', sel = '#c2d') => {
    const box = await page.locator(sel).boundingBox();
    const g = await ev((v) => ({ s: RT.app[v].scale, ox: RT.app[v].ox, oy: RT.app[v].oy }), view);
    return [box.x + g.ox + x * g.s, box.y + g.oy + y * g.s];
  };
  const h = { ev, frames, menu, at, errors, page };
  try {
    await fn(page, h);
    await frames(3);
    const lastError = await ev(() => (RT.app.lastError ? String(RT.app.lastError.stack || RT.app.lastError) : null));
    assert.equal(lastError, null, 'animation loop caught an error');
    assert.deepEqual(errors, [], 'page errors');
  } finally {
    await page.close();
    if (!givenCtx) await ctx.close();
  }
}

module.exports = { withPage, launch, close, URL };
