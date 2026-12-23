// A tiny test runner, so the tests need nothing but Node (and Playwright for
// the browser suites). Test files call test(name, fn) when they are loaded;
// run.js loads them, then runs the queue in order. fn may be async.
const assert = require('node:assert/strict');

const queue = [];
let currentFile = '';

function test(name, fn, opts = {}) {
  queue.push({ name, fn, file: currentFile, timeout: opts.timeout || 120000 });
}

/** |a - b| <= tol, with a readable message. */
function near(a, b, tol, what = 'value') {
  if (!(Math.abs(a - b) <= tol)) {
    throw new assert.AssertionError({ message: `${what}: expected ${b} ± ${tol}, got ${a}` });
  }
}

/** Every entry finite (typed arrays or plain arrays). */
function allFinite(arr, what = 'array') {
  for (let i = 0; i < arr.length; i++) {
    if (!Number.isFinite(arr[i])) throw new assert.AssertionError({ message: `${what}[${i}] is ${arr[i]}` });
  }
}

/** Deterministic pseudo-random numbers (mulberry32), for repeatable stress tests. */
function rng(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const notes = [];
/** Record a measured number next to the result (shown in the summary). */
function note(msg) { notes.push(msg); }

module.exports = { test, near, allFinite, rng, note, assert, queue, notes, setFile: (f) => { currentFile = f; } };
