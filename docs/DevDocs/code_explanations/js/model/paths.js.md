# js/model/paths.js

[← Overview](../../README.md)

## Purpose

Everything about **drawn curves**: Doppler **paths** (and the point source,
receiver or obstacle that moves along one) and the curves of **curve arrays**
(sources or receivers spread along a curve). It turns a curve's shape into a
world-space polyline with arc length, answers geometric questions about it
(position at a distance, distance to a point), turns finished drawings into
records, provides the editing handles, places curve-array elements, and runs
the **mover**: the position, speed and direction of each carrier, advanced
once per solver step, including stamping carried obstacles into the solver.

Curves are parts of ordinary object records of type `'path'`, `'curvesrc'` or
`'curverx'` (defined in [objects.js](objects.js.md)); this file holds the
curve logic so that objects.js stays general. It is loaded right after
objects.js and uses `RT.objects.toWorld`, `RT.objects.blob` and
`RT.objects.obstacleCells` at run time.

## Exports: `RT.paths`

| Name | Meaning |
|---|---|
| `VMAX` | Getter: the speed limit, `2 × C_CELLS` mm/s (600 at the default wave speed). That is Mach 2, and exactly one cell per step at any wave speed, since `DT = 0.5 / C_CELLS`. |
| `poly(o)` | The cached world polyline `{ xy, cum, n, length, closed }`. |
| `invalidate(o)` | Drop the cache after an edit; keep the mover within the new length. |
| `pointAt(o, s)` | World point at arc length `s`. |
| `tangentAt(o, s)` | Unit direction of the path at `s`. |
| `distanceTo(o, x, y)` | Shortest distance from a world point to the path. |
| `boundRadius(o)` | Radius around the pivot containing the path. |
| `simplify(pts, tol)` | Ramer-Douglas-Peucker simplification (freehand strokes). |
| `fromDrawing(d, pivot)` | Turn a finished drawing into `{ x, y, opts }` for `RT.objects.create`; `pivot` is `'centre'` (paths) or `'start'` (curve arrays). |
| `handles(o)` | Editing handles, in the format of `RT.objects.handles`. |
| `isClosed(o)` | Is the shape a loop? |
| `reset(o)`, `resetAll(objects)` | Put carriers back at the start at their start speed. |
| `advance(o, dt)` | Move one carrier by `dt` seconds. |
| `advanceAll(objects, sim, dt)` | Move every carrier, re-stamp moving obstacles, then move each moving source's driven cells. |
| `carriedObstacle(o)` | The obstacle a path carries, as an obstacle record at the carrier's position. |
| `stampObstacles(objects, sim)` | Stamp every carried obstacle into the solver (`sim.applyDynamic`). |
| `elementPoints(o)` | World positions of a curve array's elements. |
| `pos(o)` | Current world position of the carrier. |
| `speedNow(o)` | Current speed of the carrier. |
| `info(o)` | "Path length … · now … mm/s (Mach …)" for the Properties panel. |

## Shapes

Every shape is stored in the path's **local frame**: origin at its pivot
(`o.x`, `o.y`), rotated by `o.angle`. Moving or rotating a path therefore only
changes `x`, `y` or `angle`, like any other object.

| `o.shape` | Stored as | Notes |
|---|---|---|
| `'line'` | `pts: [[x, y], [x, y]]` | Two end points. |
| `'circle'` | `r` | Centre at the pivot, or at local (−r, 0) when `pivotAt` is `'start'` (curve arrays), so the pivot is the start. Starts at angle 0 and runs towards increasing angle, which is clockwise on screen (y points down). Always closed. |
| `'pen'` | `anchors: [{ x, y, ix, iy, ox, oy }]`, `closed` | Cubic Bézier segments: from anchor a to b the control points are `a + (ox, oy)` and `b + (ix, iy)`. A closed pen path with at least three anchors adds a segment back to the first. |
| `'free'` | `pts: [[x, y], …]` | A simplified freehand polyline. Open. |

## The polyline: `poly(o)`

`localSamples(o)` (private) samples the shape in local coordinates:

- line and free: the stored points;
- circle: `max(32, ⌈2πr / 2⌉)` points around, repeating the first at the end;
- pen: each Bézier segment in `max(6, ⌈length estimate / 2⌉)` steps (the
  estimate is the control polygon's length), so samples are at most about
  2 mm apart.

`poly(o)` converts the samples to world coordinates with `toWorld`, computes
the cumulative arc length `cum[k]`, and caches the result in a `WeakMap` keyed
by the record. The cache lives outside the record, so it is never saved and
disappears with the object. `invalidate(o)` must be called after any edit that
changes the shape, position or angle; `app.objectChanged()` and
`app.resizeTank()` do this.

`pointAt(o, s)` finds the segment containing `s` by binary search on `cum` and
interpolates linearly. Because the polyline is dense, linear interpolation is
smooth enough for motion.

## Creating curves from drawings: `fromDrawing(d, pivot)`

The app's draw tools build a draft in world coordinates; when it is finished,
`fromDrawing` returns the pivot and the shape relative to it. With
`pivot = 'centre'` (paths):

| Draft | Pivot | Stored shape |
|---|---|---|
| `{ shape: 'line', a, b }` | Midpoint | Ends relative to the midpoint |
| `{ shape: 'circle', c, r }` | Centre | `r` |
| `{ shape: 'pen', anchors, closed }` | Centre of the anchors' bounding box | Anchors relative to it (handle offsets unchanged) |
| `{ shape: 'free', pts }` | Centre of the bounding box | Points relative to it |

With `pivot = 'start'` (curve arrays) the pivot is the curve's first point:
the line's start, the circle's start (centre + (r, 0), stored with
`pivotAt: 'start'`), the first pen anchor, or the first freehand point; the
shape is stored relative to it.

### `simplify(pts, tol)`

Ramer-Douglas-Peucker: keeps the points that deviate more than `tol` from the
chord between kept points. When a stroke closes on itself (first and last
points coincide), distances are measured to the start point instead of the
zero-length chord; measuring to the chord there once discarded every point of
a closed loop.

## Motion

Mover state lives in a second `WeakMap`: `{ s, v, dir }`, the arc position
(0 to length), the current speed and the direction of travel (+1 or −1). It is
created on first use at `s = 0`, `v` = the set speed.

### `advance(o, dt)`

Per solver step (`dt` = `DT`, 1/600 s at the default wave speed):

1. `v0` = the set speed (clamped to 0–`VMAX`); `accel` = `o.accel` with
   *Acceleration*, else 0.
2. Constant velocity: `v = v0`. Acceleration: `v += accel × dt`, clamped to
   0–`VMAX`.
3. If `v` has reached 0 while decelerating (and `v0 > 0`), the pass ends where
   the carrier stopped: *Oscillate* turns round, *Sweep* jumps back to the
   start; speed returns to `v0`.
4. Otherwise `s += dir × v × dt`. At the end of the path: *Oscillate* reflects
   (`s = 2L − s`, `dir = −1`); *Sweep* jumps to the start, or for a closed path
   wraps round (`s −= L`). At the start while going back: reflect forward.
   Every new pass restarts at `v0`.

`pos(o)` maps `s` to a position, using `L − s` when the direction is
*Reverse*.

### `advanceAll(objects, sim, dt)`

Called by the app before every solver step. It advances every path that
carries something; if any carries an obstacle (or obstacles were stamped
before), it calls `stampObstacles`; then, for each simulation element with a
`mover` (the moving point sources built by `objects.buildElements`), it
replaces the element's cells and weights with a fresh `blob` at the carrier's
new position. Moving receivers need nothing here: the recorder samples at
`pos(o)` after the step.

### Carried obstacles

`carriedObstacle(o)` builds an obstacle record at the carrier's position and
direction of travel: `type` = `o.obShape`; a line stands across the direction
of travel (`angle` = tangent + 90°), a box and a circle follow it; sizes from
`obLen`, `obThick`, `obW`, `obH`, `obR`; `material`, `n`, `reflect` from the
path. The 2D view draws this record as an ordinary obstacle.

`stampObstacles(objects, sim)` collects `RT.objects.obstacleCells(sim, rec,
true)` for every carried obstacle and passes them to `sim.applyDynamic`
(null when there are none, which clears the previous stamp). The app also
calls it after every rasterise and on Reset waves, so moving obstacles are in
place even while paused.

A moving mirror reflects with the double Doppler shift
*f* (1 + *v*/*c*) / (1 − *v*/*c*): measured 22.56 Hz for 15 Hz at Mach 0.2
(theory 22.50).

## Curve arrays: `elementPoints(o)`

N = `round(o.elements)` points at equal arc length along the polyline:
spacing L / (N − 1) on an open curve (first and last element at the ends),
L / N on a closed one (so the last does not repeat the first). One element
sits at the start. Used by `objects.buildElements` (sources),
`objects.elementPositions` (receivers), the 2D and 3D views and the
far-field marker.

### Why the moving source is physically right

A source element keeps a running sum `acc` of its signal and adds
`acc × weights` to the surface height each step (see
[simulation.js](../core/simulation.js.md)). Moving the weights while keeping the
running sum makes it a moving *mass source* with strength `acc(t)`: the
standard model of a moving monopole in acoustics. Its waves show the textbook
Doppler shifts: measured 25.05 / 16.66 Hz against 25.00 / 16.67 Hz for a 20 Hz
source at Mach 0.2 ahead and behind, 33.71 / 14.27 against 33.33 / 14.29 at
Mach 0.4, and 11.95 / 28.05 against 12 / 28 Hz for a receiver moving at Mach 0.4
away from and towards a still source. A 20-second oscillating run stayed
bounded, with no drift.

At Mach 0.6 the wave ahead measured 52.8 Hz instead of 50: its wavelength is
squeezed to 6 mm, below the grid's ~8 mm resolution limit, where numerical
dispersion slows it.

## Editing: `handles(o)`

| Shape | Handles |
|---|---|
| Line | Each end point; sets it to the pointer's local position. A start-pivot curve has no handle at its start. |
| Circle | One at local (r, 0); sets `r` to the pointer's distance (3–2000). With a start pivot, one on the far side, local (−2r, 0), setting `r` to half the distance (3–1000). |
| Pen | Each anchor (moves the anchor; its handles move with it; with a start pivot, not the first). For smooth anchors, both control points, flagged `ctrl: true` with the anchor's position (`ax`, `ay`) so the renderer can draw the link line. Dragging one sets it and mirrors the other, keeping the curve smooth. |
| Free | None. |

## Pitfalls

- Call `invalidate(o)` after changing anything geometric, or the motion and
  drawing will use the old shape.
- The mover state and the polyline cache are not part of the record: they are
  rebuilt on load and reset by Reset waves.
- Keep `VMAX` at or below one cell per step (`1 / DT = 2 × C_CELLS`): above
  that the blob would skip cells. Internally the module calls `vmax()` so the
  limit follows the wave speed at once.
