// Accessibility rules from docs/CLAUDE.md, in every theme and in the menus,
// tooltips and dialogs: text contrast >= 4.5:1, text >= 12 px, no uppercase.
// Icon glyphs (tool icons) are graphics: they need 3:1 (WCAG 1.4.11).
const { test, assert, note } = require('../lib/harness');
const { withPage } = require('../lib/browser');

const audit = (page) => page.evaluate(() => {
  const parse = (c) => { const m = c.match(/[\d.]+/g).map(Number); return { r: m[0], g: m[1], b: m[2], a: m[3] ?? 1 }; };
  const lum = ({ r, g, b }) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const bgOf = (el) => { for (let e = el; e; e = e.parentElement) { const c = parse(getComputedStyle(e).backgroundColor); if (c.a > 0.5) return c; } return parse(getComputedStyle(document.body).backgroundColor); };
  const out = [];
  for (const el of document.querySelectorAll('body *')) {
    if (!el.offsetParent && getComputedStyle(el).position !== 'fixed') continue;
    const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) || (['INPUT', 'SELECT'].includes(el.tagName) && !['color', 'range', 'checkbox', 'file'].includes(el.type));
    if (!own) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none') continue;
    const L1 = lum(parse(cs.color)), L2 = lum(bgOf(el));
    out.push({ t: (el.value || el.textContent).trim().slice(0, 30), ratio: (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05), size: parseFloat(cs.fontSize), upper: cs.textTransform === 'uppercase', dis: !!(el.disabled || el.closest('button:disabled')), icon: !!el.closest('i.ic, .ricon, .ico') });
  }
  return out;
});

test('text contrast, size and case in every theme (panels, menus, tooltip, dialogs)', () => withPage(async (page, h) => {
  const themes = await h.ev(() => Object.keys(RT.themes));
  const report = [];
  for (const th of themes) {
    await h.ev((t) => RT.app.setTheme(t), th);
    let all = [];
    for (const [ws, preset] of [['tank', 'fdm'], ['doppler', 'doppler-pass'], ['farfield', 'ff-steer']]) {
      await h.ev(([w, p]) => { RT.app.setWorkspace(w); RT.app.loadPreset(p); RT.app.select(RT.app.objects[0]); }, [ws, preset]);
      await h.frames(2);
      all = all.concat(await audit(page));
    }
    await page.click('.menu-btn[data-menu="create"]');
    await page.locator('.menu-pop .mi', { hasText: 'Sources' }).first().hover();
    await page.waitForSelector('.menu-pop >> nth=1');
    all = all.concat(await audit(page));
    await page.keyboard.press('Escape');
    await page.hover('#waveField');
    await page.waitForSelector('#tip:not([hidden])');
    all = all.concat(await audit(page));
    await page.mouse.move(700, 500);
    for (const open of ['RT.dialogs.open("#dlgShortcuts")', 'RT.app.openColors()', 'RT.app.openSavePreset()']) {
      await h.ev((code) => { (0, eval)(code); }, open);
      all = all.concat(await audit(page));
      await h.ev(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
    }
    const live = all.filter((r) => !r.dis);
    const minRatio = Math.min(...live.filter((r) => !r.icon).map((r) => r.ratio));
    report.push(`${th} ${minRatio.toFixed(2)}:1`);
    const low = live.filter((r) => r.ratio < (r.icon ? 3 : 4.5)).map((r) => `${r.t} (${r.ratio.toFixed(2)})`);
    assert.deepEqual([...new Set(low)], [], `${th}: low contrast`);
    assert.deepEqual(live.filter((r) => !r.icon && r.size < 12).map((r) => r.t), [], `${th}: text under 12 px`);
    assert.deepEqual(all.filter((r) => r.upper).map((r) => r.t), [], `${th}: uppercase text`);
  }
  note('lowest contrast: ' + report.join(', '));
}), { timeout: 300000 });
