// Partly reflective material, by the image method: a point source in front of
// a long wall; the reflected wave (field with the wall minus field without)
// at a probe in front, against the free field at the image distance.
const { test, near, note } = require('../lib/harness');
const { RT } = require('../lib/load');
const { phasors, amp } = require('../lib/measure');
const C = RT.objects.create;

const W = 760, H = 600, SX = 200, SY = 300, WX = 340, f = 15;
const P = [SX + 40, SY], IMG = [SX + 2 * (WX - SX) - 40, SY], B = [WX + 120, SY], BFREE = [WX + 120, SY];
let ref = null;
function measure(wall) {
  if (!ref) ref = phasors(W, H, [C('point', SX, SY, { freq: f })], [P, IMG, BFREE], f, 1.6, 2.6);
  const got = phasors(W, H, [C('point', SX, SY, { freq: f }), wall], [P, B], f, 1.6, 2.6);
  const R = amp([got[0][0] - ref[0][0], got[0][1] - ref[0][1]]) / amp(ref[1]);
  const T = amp(got[1]) / amp(ref[2]);
  return [R, T];
}
const line = (reflect) => C('line', WX, SY, { length: 1200, thickness: 3, angleDeg: 90, material: 'partial', reflect });

for (const r of [0, 25, 50, 90]) {
  test(`partly reflective wall at ${r} %: reflects ${r} % and lets the rest through`, () => {
    const [R, T] = measure(line(r));
    note(`R ${(100 * R).toFixed(1)} %, T ${(100 * T).toFixed(1)} %`);
    near(R, r / 100, 0.02, 'reflection');
    near(T, 1 - r / 100, 0.03, 'transmission');
  }, { timeout: 300000 });
}

test('partly reflective box at 50 %: reflects 50 %, absorbs the rest', () => {
  const [R, T] = measure(C('box', WX + 150, SY, { w: 300, h: 1200, material: 'partial', reflect: 50 }));
  note(`R ${(100 * R).toFixed(1)} %, T ${(100 * T).toFixed(1)} %`);
  near(R, 0.5, 0.02, 'reflection');
  near(T, 0, 0.02, 'transmission');
}, { timeout: 300000 });

test('partly reflective box at 0 %: reflects (almost) nothing and absorbs the rest', () => {
  const [R, T] = measure(C('box', WX + 150, SY, { w: 300, h: 1200, material: 'partial', reflect: 0 }));
  note(`R ${(100 * R).toFixed(1)} %, T ${(100 * T).toFixed(1)} %`);
  near(R, 0, 0.03, 'reflection');
  near(T, 0, 0.02, 'transmission');
}, { timeout: 300000 });

test('reference materials: reflective wall reflects all, opaque box almost nothing', () => {
  const [Rr] = measure(C('line', WX, SY, { length: 1200, thickness: 3, angleDeg: 90, material: 'reflective' }));
  const [Ro] = measure(C('box', WX + 150, SY, { w: 300, h: 1200, material: 'opaque' }));
  note(`reflective ${(100 * Rr).toFixed(1)} %, opaque ${(100 * Ro).toFixed(1)} %`);
  near(Rr, 1, 0.02, 'reflective');
  near(Ro, 0, 0.03, 'opaque');
}, { timeout: 300000 });
