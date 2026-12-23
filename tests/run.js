#!/usr/bin/env node
// Runs the test suites:  node tests/run.js [suite ...] [--grep regex]
//   suites: unit, physics, regression, browser, stress (default: all, in that order)
// Exit code 0 when everything passes. Browser suites need Playwright with
// Chromium (see tests/README.md).
const fs = require('fs');
const path = require('path');
const H = require('./lib/harness');

const ALL = ['unit', 'physics', 'regression', 'browser', 'stress'];
const args = process.argv.slice(2);
const gi = args.indexOf('--grep');
const grep = gi >= 0 ? args.splice(gi, 2)[1] : null;
const suites = args.length ? args : ALL;
for (const s of suites) if (!ALL.includes(s)) { console.error(`Unknown suite "${s}". Suites: ${ALL.join(', ')}`); process.exit(2); }

for (const s of suites) {
  const dir = path.join(__dirname, s);
  for (const f of fs.readdirSync(dir).filter((n) => n.endsWith('.test.js')).sort()) {
    H.setFile(`${s}/${f}`);
    require(path.join(dir, f));
  }
}

const withTimeout = (p, ms, name) => Promise.race([
  p, new Promise((_, rej) => setTimeout(() => rej(new Error(`timed out after ${ms / 1000} s: ${name}`)), ms).unref()),
]);

(async () => {
  const re = grep ? new RegExp(grep) : null; // --grep takes a regular expression
  const list = H.queue.filter((t) => !re || re.test(`${t.file} ${t.name}`));
  let pass = 0, fail = 0, lastFile = '';
  const failures = [];
  const t0 = Date.now();
  for (const t of list) {
    if (t.file !== lastFile) { console.log(`\n${t.file}`); lastFile = t.file; }
    const start = Date.now();
    H.notes.length = 0;
    try {
      await withTimeout(Promise.resolve().then(t.fn), t.timeout, t.name);
      pass++;
      console.log(`  ✓ ${t.name} (${((Date.now() - start) / 1000).toFixed(1)} s)${H.notes.length ? '\n      ' + H.notes.join('\n      ') : ''}`);
    } catch (err) {
      fail++;
      failures.push({ t, err });
      console.log(`  ✗ ${t.name}\n      ${String(err && err.message || err).split('\n').join('\n      ')}`);
    }
  }
  try { await require('./lib/browser').close(); } catch (_) { /* not used */ }
  console.log(`\n${pass} passed, ${fail} failed, ${list.length} total in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  if (failures.length) {
    console.log('\nFailures:');
    for (const { t, err } of failures) console.log(`  ${t.file} › ${t.name}\n    ${(err && err.stack || String(err)).split('\n').slice(0, 4).join('\n    ')}`);
  }
  process.exit(fail ? 1 : 0);
})();
