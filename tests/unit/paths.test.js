// Paths and curve arrays: geometry, element spacing, pivots, freehand loops.
const { test, assert, near } = require('../lib/harness');
const { RT } = require('../lib/load');
const O = RT.objects, P = RT.paths;

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

test('curve array: N elements, equally spaced along a straight curve, first one at the pivot', () => {
  for (const n of [1, 2, 8, 64]) {
    const o = O.create('curvesrc', 100, 100, { shape: 'line', pts: [[0, 0], [0, 140]], elements: n });
    const pts = P.elementPoints(o);
    assert.equal(pts.length, n);
    near(pts[0][0], 100, 1e-6, 'first x'); near(pts[0][1], 100, 1e-6, 'first y');
    if (n > 1) {
      const d0 = dist(pts[0], pts[1]);
      for (let i = 1; i < n - 1; i++) near(dist(pts[i], pts[i + 1]), d0, 1e-3, 'spacing');
    }
  }
});

test('curve array on a circle: pivot at the start, elements on the circle, L/N apart', () => {
  const o = O.create('curverx', 200, 200, { shape: 'circle', r: 50, elements: 10 });
  const pts = P.elementPoints(o);
  assert.equal(pts.length, 10);
  // Centre sits r behind the pivot (start-pivoted circle).
  const cx = pts.reduce((s, p) => s + p[0], 0) / 10, cy = pts.reduce((s, p) => s + p[1], 0) / 10;
  for (const p of pts) near(Math.hypot(p[0] - cx, p[1] - cy), 50, 0.5, 'radius');
  near(dist(pts[0], pts[1]), 2 * 50 * Math.sin(Math.PI / 10), 0.5, 'chord');
});

test('pen-drawn curve array follows the anchors', () => {
  const a = (x, y) => ({ x, y, ix: 0, iy: 0, ox: 0, oy: 0 }); // corner anchors (handles are offsets; none here)
  const d = { shape: 'pen', anchors: [a(100, 100), a(200, 150), a(300, 100)], closed: false };
  const g = P.fromDrawing(d, 'start');
  assert.ok(g, 'fromDrawing returned nothing');
  const o = O.create('curvesrc', g.x, g.y, { ...g.opts, elements: 5 });
  const pts = P.elementPoints(o);
  assert.equal(pts.length, 5);
  near(pts[0][0], 100, 1, 'start x'); near(pts[0][1], 100, 1, 'start y');
  near(pts[4][0], 300, 1.5, 'end x'); near(pts[4][1], 100, 1.5, 'end y');
});

test('closed freehand loop survives simplification (regression: closed loops were dropped)', () => {
  const pts = [];
  for (let k = 0; k <= 60; k++) { const t = (2 * Math.PI * k) / 60; pts.push([200 + 60 * Math.cos(t), 150 + 40 * Math.sin(t)]); }
  const s = P.simplify(pts, 1.5);
  assert.ok(s.length >= 8, `kept only ${s.length} points`);
});

test('a path carrying an obstacle stamps it and clears it again', () => {
  O.setTank(400, 250);
  const sim = new RT.Simulation(400, 250);
  const path = O.create('path', 200, 120, { shape: 'line', pts: [[-100, 0], [100, 0]], carries: 'obstacle', obShape: 'box', material: 'reflective' });
  O.rasterize(sim, [path]);
  P.stampObstacles([path], sim);
  const walls = () => sim.wall.reduce((s, v) => s + v, 0);
  assert.ok(walls() > 0, 'moving obstacle not stamped');
  path.carries = 'none';
  P.stampObstacles([path], sim);
  assert.equal(walls(), 0, 'cells left behind');
});
