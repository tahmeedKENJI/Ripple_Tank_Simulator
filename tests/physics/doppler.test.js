// Doppler: moving source and moving mirror against theory.
const { test, near, note } = require('../lib/harness');
const { RT } = require('../lib/load');
const { run, freq, K } = require('../lib/measure');
const C = RT.objects.create;

test('moving source at Mach 0.4: f/(1 - M) ahead, f/(1 + M) behind', () => {
  const c = K.C_CELLS, v = 0.4 * c, f0 = 20;
  const path = C('path', 450, 130, { shape: 'line', pts: [[-350, 0], [350, 0]], carries: 'source', freq: f0, speed: v });
  const T = 700 / v;
  const { rec } = run(900, 260, [path], [[880, 130], [20, 130]], T);
  const ahead = freq(rec[0], 1.0, T * 0.85), behind = freq(rec[1], 1.8, T);
  note(`ahead ${ahead.toFixed(2)} Hz (theory ${(f0 / 0.6).toFixed(2)}), behind ${behind.toFixed(2)} Hz (theory ${(f0 / 1.4).toFixed(2)})`);
  near(ahead, f0 / 0.6, 0.015 * f0 / 0.6, 'ahead');
  near(behind, f0 / 1.4, 0.015 * f0 / 1.4, 'behind');
}, { timeout: 300000 });

test('moving mirror: the echo is shifted by (1 + M)/(1 - M)', () => {
  const W = 820, H = 220, f0 = 15, v = 60, c = K.C_CELLS;
  const src = () => C('point', 100, 110, { freq: f0 });
  const mirror = C('path', 475, 110, { shape: 'line', pts: [[225, 0], [-225, 0]], carries: 'obstacle', obShape: 'line', obLen: 400, obThick: 4, material: 'reflective', speed: v });
  const probe = [150, 110];
  const tHit = 600 / (c + v), xHit = 100 + c * tHit, tA = tHit + (xHit - 150) / c, T = 450 / v;
  const a = run(W, H, [src(), mirror], [probe], T).rec[0];
  const b = run(W, H, [src()], [probe], T).rec[0];
  const echo = a.map((x, i) => x - b[i]);
  const got = freq(echo, tA + 0.3, T), want = (f0 * (1 + v / c)) / (1 - v / c);
  note(`echo ${got.toFixed(2)} Hz, theory ${want.toFixed(2)} Hz`);
  near(got, want, 0.01 * want, 'echo frequency');
}, { timeout: 300000 });
