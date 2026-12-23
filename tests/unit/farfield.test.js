// Far field: where it starts (every source type), the measurement contour, lobe finding.
const { test, assert, near } = require('../lib/harness');
const { RT } = require('../lib/load');
const O = RT.objects;
const tank = { W: 900, H: 700 };

test('far-field start exists for every source type (regression: only linear arrays showed it)', () => {
  O.setTank(900, 700);
  const lambda = RT.const.C_CELLS / 25;
  for (const t of ['point', 'array', 'linesrc', 'headlight', 'laser', 'curvesrc']) {
    const o = O.create(t, 450, 350, { freq: 25 });
    const info = RT.farFieldStart([o], 25, tank, false);
    assert.ok(info, `${t}: no far-field start`);
    assert.ok(info.R >= 2 * lambda - 1e-9, `${t}: R ${info.R} < 2 lambda`);
  }
  const path = O.create('path', 450, 350, { carries: 'source' });
  assert.ok(RT.farFieldStart([path], 25, tank, false), 'path carrying a source');
});

test('far-field start values: point source 2λ, array 2D²/λ with D = its length', () => {
  const f = 25, lambda = RT.const.C_CELLS / f;
  const pt = RT.farFieldStart([O.create('point', 100, 100)], f, tank);
  assert.equal(pt.rule, 'wavelength'); near(pt.R, 2 * lambda, 1e-9, 'R');
  const arr = O.create('array', 300, 300, { length: 84 });
  const a = RT.farFieldStart([arr], f, tank);
  assert.equal(a.rule, 'aperture'); near(a.D, 84, 1e-9, 'D'); near(a.R, 2 * 84 * 84 / lambda, 1e-6, 'R');
  near(a.c[0], 300, 1e-9, 'cx'); near(a.c[1], 300, 1e-9, 'cy');
});

test('far-field start for a curve array spans its elements', () => {
  const o = O.create('curvesrc', 200, 200, { shape: 'line', pts: [[0, 0], [0, 120]], elements: 7 });
  const info = RT.farFieldStart([o], 25, tank);
  near(info.D, 120, 1e-6, 'D'); near(info.c[1], 260, 1e-6, 'centre y');
});

test('whole scene: obstacles count, receivers do not, no sources gives null', () => {
  const src = O.create('point', 300, 350), dish = O.create('parabola', 330, 350, { aperture: 120 });
  const alone = RT.farFieldStart([src], 25, tank);
  const withDish = RT.farFieldStart([src, dish], 25, tank, true);
  assert.ok(withDish.D >= 120 && withDish.R > alone.R);
  const rx = RT.farFieldStart([src, O.create('receiver', 800, 600)], 25, tank);
  near(rx.D, alone.D, 1e-9, 'receiver ignored');
  assert.equal(RT.farFieldStart([dish], 25, tank), null);
});

test('drawn contour matches the cells the transform samples', () => {
  const sim = new RT.Simulation(300, 200);
  const ff = new RT.FarField();
  ff.setup(sim);
  const r = RT.farfieldContour(300, 200);
  const xs = [], ys = [];
  for (let k = 0; k < ff.M; k++) { const i = ff.cells[3 * k]; xs.push(i % 300); ys.push(Math.floor(i / 300)); }
  assert.equal(Math.min(...xs), r.x0); assert.equal(Math.max(...xs), r.x1);
  assert.equal(Math.min(...ys), r.y0); assert.equal(Math.max(...ys), r.y1);
});

test('lobe finder: peak and -3 dB width of a synthetic cos^n pattern', () => {
  const n = 720, pat = new Float32Array(n);
  for (let j = 0; j < n; j++) { const th = (2 * Math.PI * j) / n - Math.PI / 6; pat[j] = Math.max(0, Math.cos(th)) ** 20; }
  const L = RT.farfieldLobe(pat);
  near(L.peak, 30, 0.5, 'peak');
  const half = 2 * Math.acos(Math.SQRT1_2 ** (1 / 20)) * 180 / Math.PI;
  near(L.width, half, 0.6, 'width');
});
