# js/model/objects.js

[← Overview](../../README.md)

## Purpose

The object model. Everything you can place in the tank is a plain record, and
this file holds every function that interprets those records:

- the **types** and their defaults, naming and colours;
- the **signals** sources send;
- **geometry** in each object's local frame;
- **rasterising** obstacles into the simulation's media;
- turning sources into **emitters** (driven cells);
- editing **handles**, **hit tests** and the inspector **schema**;
- **saving and restoring** records.

It reads `RT.const`, `RT.theme` and the `RT.Simulation` arrays; it never touches
the DOM. Drawn curves (Doppler paths and curve arrays) are types here too, but
their geometry and motion live in [paths.js](paths.js.md); the functions below
delegate to `RT.paths` for them.

## Exports

| Name | Meaning |
|---|---|
| `RT.TYPES` | Type table (below). |
| `RT.MATERIALS` | `{ reflective: {id: 1}, opaque: {id: 2}, refractive: {id: 3}, partial: {id: 4} }` with labels (and `short` for partial). |
| `RT.signal(src, t, only)` | A source's drive at time t. |
| `RT.chirp(src, ts)` | A chirp's drive, `ts` seconds after the source was switched on. |
| `RT.tonesOf(src)` | A source's tones, main tone first. |
| `RT.MAX_TONES` | 8 extra tones per source. |
| `RT.objects` | `create, clone, restore, resetCounters, exportCounters, importCounters, syncPathKind, blob, toLocal, toWorld, lensGeom, parabolaDepth, insideLocal, boundRadius, rasterize, obstacleCells, sheetSigma, isThin, trigger, clearTriggers, triggerTimes, buildElements, handles, hit, schema, setTank, spanLength, recolor, elementPositions, laserHalfHeight, LASER_BODY, isCurve, isRxArray, insidePoly, strokeSegments` |

## Records

```js
{ id, type, kind, name, x, y, angle, ...typeParams }
```

| Field | Meaning |
|---|---|
| `id` | Unique number (also keys the waveform recorder). |
| `type` | Key in `TYPES`. |
| `kind` | `'source'`, `'receiver'` or `'obstacle'`; for paths, `'source'`, `'receiver'`, `'obstacle'` or `'path'` depending on what they carry. |
| `name` | S1…, R1…, or "Box 1" style for obstacles. Editable. |
| `x`, `y` | Pivot position in cells. |
| `angle` | Radians. |
| `colorIndex`, `color` | Sources and receivers: palette index and the resolved colour. |
| `start` | Sources: simulation time the source was switched on (envelope origin). |
| `material`, `n`, `reflect` | Obstacles: material key, refractive index, and reflectivity (% of the amplitude, partly reflective material). |

### Types and their parameters

| Type | Kind | Parameters (defaults) |
|---|---|---|
| `point` | source | — |
| `array` | source | `length` 100, `elements` 51, `steer` 0 (degrees) |
| `linesrc` | source | `length` 160, `emit` `'forward'` / `'both'`, `span` `'custom'` / `'full'` |
| `headlight` | source | `focal` 10, `aperture` 70, `thickness` 3 |
| `laser` | source | `freq` 30, `width` 50, `focus` `'collimated'` / `'focused'`, `focusDist` 160 |
| `receiver` | receiver | — |
| `rxarray` | receiver | `length` 120, `elements` 16, `display` `'stacked'` / `'image'` |
| `line` | obstacle | `length` 100, `thickness` 3 |
| `parabola` | obstacle | `focal` 25, `aperture` 120, `thickness` 3 |
| `box` | obstacle | `w` 60, `h` 40 |
| `circle` | obstacle | `r` 25 |
| `lens` | obstacle | `aperture` 110, `thickness` 34 |
| `freeform` | obstacle | `pts` (local, pivot at the drawing's centre), `closed` false, `fill` `'filled'` / `'outline'`, `thickness` 3 |
| `curvesrc` | source | Curve fields (`shape`, `pts`, `r`, `anchors`, `closed`, `pivotAt` `'start'`), `elements` 8, `phasing` `'none'` / `'steer'`, `steer` 0 (degrees), plus every source field |
| `curverx` | receiver | Curve fields, `elements` 16, `display` `'stacked'` / `'image'` |
| `path` | path / source / receiver | Shape: `shape` `'line'`/`'circle'`/`'pen'`/`'free'`, `pts`, `r`, `anchors`, `closed` (see [paths.js](paths.js.md)). Carrier: `carries` `'none'`/`'source'`/`'receiver'`/`'obstacle'`, `motion` `'constant'`/`'accel'`, `speed` 100 (mm/s), `accel` 50 (mm/s²), `replay` `'sweep'`/`'oscillate'`, `direction` `'forward'`/`'reverse'`, every source field, and the carried obstacle (`CARRIED_OBSTACLE`): `obShape` `'line'`/`'box'`/`'circle'`, `obLen` 40, `obThick` 4, `obW` 30, `obH` 20, `obR` 12, `material`, `n`, `reflect`. |

Every source also has `SOURCE_DEFAULTS`: `freq` 15, `amp` 1, `phase` 0
(degrees), `wave` `'sine'` / `'pulse'` / `'chirp'`, `repeat` 1 (s), `tones` []
(each `{ freq, amp, phase }`), `chirpTo` 30 (Hz), `chirpLen` 0.5 (s),
`farLabel` true, `pulseMode` `'auto'` / `'manual'`.
Obstacles get `material` `'reflective'`, `n` 1.5 and `reflect` 50.

`isCurve(o)` is true for `path`, `curvesrc` and `curverx`; `isRxArray(o)` for
`rxarray` and `curverx` (receivers with one waveform channel per element).

## Creating, naming, colouring

- **Counters**: one per kind for sources and receivers (S1, S2… share one
  counter), one per shape for obstacles, and one for paths ("Path 1",
  whatever they carry). `resetCounters()` restarts them (used by Clear tank).
- **`syncPathKind(o)`**: sets a path's `kind` from `carries`. When a path
  starts carrying a source or receiver it takes the next colour in that
  sequence (advancing the S or R counter); carrying nothing or an obstacle,
  it loses its colour. Called by `create()` and by `app.objectChanged()`.
- **`create(type, x, y, opts)`**: new record with the next id, a name, a
  colour, kind-specific fields, then `opts` merged over the top
  (`opts.angleDeg` is converted to `angle`). Each source gets its **own copy**
  of `tones` (a shared default array once leaked edits between sources), and
  every curve its own copy of `pts` and `anchors`.
- **`clone(o)`**: deep copy with a new id and name.
- **`recolor(objects)`**: reassigns colours from the current palette after a
  theme change (sources and receivers, including path carriers).
- **`exportCounters()` / `importCounters(s, objects)`**: save and restore the
  counters and next id; the next id is kept above every existing id.
- **`restore(saved)`**: rebuilds a saved record: `create()` with the saved
  fields over fresh defaults (so old saves gain new fields), keeping the saved
  id and colour index; a path's kind is recomputed from what it carries.
  Returns `null` for unknown types or missing coordinates.

## Signals

`tonesOf(src)` returns `[{freq, amp, phase}, ...src.tones]`.

`signal(src, t, only = -1)`:

- returns 0 before `src.start` or if no tone has a positive frequency;
- `fmin` = the lowest positive tone frequency;
- **chirp**: `chirp(src, t − start)` for the main tone; extra tones (`only`
  > 0) return 0. Within each repeat period `max(repeat, chirpLen)`, for
  `tp ≤ chirpLen`: `amp · env · sin(2π(f0·tp + (f1 − f0)·tp²/(2T)) + phase)`,
  a linear sweep from `freq` to `chirpTo` over `T = chirpLen`, with
  raised-cosine fades at both ends lasting `min(T/4, 1.5 / min(f0, f1))`;
  silent for the rest of the period. Measured: the zero-crossing frequency
  follows `f0 + (f1 − f0)·t/T` to within 0.05 Hz.
- **pulse**: time within the period `tp = (t − start) mod repeat`; each tone
  contributes `amp · exp(−z²) · sin(2πf(tp − tc) + phase)` with
  `tc = 1.5 / fmin` and `z = (tp − tc)·f / 0.55` (`burst()`);
- **manual pulse** (`pulseMode: 'manual'`): silent except for one `burst()`
  per trigger time `t0`, with `tp = t − t0` for `0 ≤ tp < 4 tc`. Trigger
  times live in a private `WeakMap`, not on the object, so they are never
  saved: `objects.trigger(src, t)` adds one (dropping any more than 30 s
  old), `objects.clearTriggers(src)` forgets them, `objects.triggerTimes(src)`
  lists them. Delayed array elements call `signal` with `t − delay`, which
  can be earlier than a trigger; those calls return 0 until it is reached;
- **manual chirp**: the same triggers, one `sweep(src, t − t0, T)` each.
  `chirp()` (automatic) is `sweep()` at `ts mod max(repeat, T)`, so a manual
  sweep is sample for sample the automatic one;
- **continuous**: each tone contributes `amp · sin(2πf·t + phase)` using
  absolute time (so equal-frequency sources stay coherent), all multiplied by
  a smoothstep ramp `r²(3 − 2r)` with `r = min(1, (t − start)·fmin / 2)`;
- with `only ≥ 0`, only that tone is summed. Because every tone shares the
  envelope, the per-tone signals sum exactly to the total.

## Geometry

- **`toLocal(o, wx, wy)` / `toWorld(o, lx, ly)`**: convert between world and
  the object's frame (origin at the pivot, rotated by `angle`).
- **`lensGeom(o)`**: a biconvex lens is the intersection of two circles of
  radius R centred at ±d: `a = aperture/2`, `t = thickness/2` (capped below
  the aperture), `R = (a² + t²)/(2t)`, `d = R − t`.
- **`parabolaDepth(f, A)`** = A²/(16f): depth of `x = y²/(4f)` at half-aperture.
- **`parabolaHit`** (private): distance from a point to the parabola,
  normalised by its slope, compared with half the thickness.
- **`insideLocal(o, lx, ly, pad)`**: point-in-shape for line (capsule), parabola
  (opening towards +x, vertex at the pivot), headlight shell (vertex at −focal,
  so the pivot is the focus), box, circle, lens and freehand (within half the
  thickness of the stroke, or inside it when it is closed and filled); `pad`
  grows the shape.
- **`insidePoly(x, y, pts)`**: even-odd point-in-polygon.
- **`strokeSegments(o)`**, **`strokeDistance(o, lx, ly)`** (private): a
  freehand stroke's segments (with the closing one when closed) and the
  distance to them.
- **`boundRadius(o)`**: a radius that contains the shape; limits rasterising
  and drawing to nearby cells.
- **`spanLength(o)`**: a line source's length, or 2 × the tank diagonal when it
  spans the tank.
- **`elementPositions(o)`**: world positions of a receiver array's elements,
  evenly spaced along local y, element 1 at −length/2; for `curverx`,
  `RT.paths.elementPoints(o)`.
- **`laserHalfHeight(o)`**, **`LASER_BODY`** (26 mm): the laser housing's size,
  shared with the renderer and hit test.

## Rasterising

### `obstacleCells(sim, o, moving = false)`

The cells one obstacle covers at its current pose, and the media values for
each, as parallel arrays `{ cells, mat, c2, absorb, pdamp, opaque }`. Used by
`rasterize` for every static obstacle and by `paths.stampObstacles` for
moving ones (any record with an obstacle's fields works, which is how a
carried obstacle is drawn in).

1. Visit the cells inside `boundRadius` and test `insideLocal`, or, for a
   partly reflective wall, `sheetHit` (below).
2. For partly reflective solids and moving opaque obstacles, compute each
   cell's depth below the surface (1 = touching water) by stepping inward
   from the boundary, up to 8 cells.
3. For each cell: `mat` = material id; `c2` = `C2 / n²` if refractive (n
   clamped to `N_MIN`–`N_MAX`) else `C2`; and by material:

| Material | Values |
|---|---|
| reflective | `mat` 1 (the solver holds `p` at 0) |
| opaque | `opaque = OPAQUE_DAMP` (blurred later by the solver); when moving, `absorb = OPAQUE_DAMP · (depth/3)²` instead (an unblurred ramp) |
| refractive | `c2 = C2 / n²` |
| partial, wall (`isThin`: line, parabola, open or outline freehand) | `pdamp = sheetSigma(R) / width` on a one-cell sheet along the centre line (0 at 0 %: the sheet is plain water) |
| partial, solid (box, circle, lens, filled freehand) | skin (depth 1): `pdamp = sheetSigma(R)`; inside: `absorb = OPAQUE_DAMP · ((depth − 1)/4)²` |

### Partly reflective material

- **`sheetSigma(R)`** = `SHEET_CAL · R / (1 − R)` (R clamped to 0–0.995,
  `SHEET_CAL` = 1): the total p-only damping that makes a thin layer reflect
  a fraction R of the amplitude (a thin shunt reflects *s* / (1 + *s*) at
  Courant 0.5, see [simulation.js](../core/simulation.js.md)). The measured
  calibration needed no correction.
- **`sheetHit(o, lx, ly)`** (private): for a thin shape, whether the cell
  lies on a one-cell sheet along the centre curve. The sheet's width is
  `|nx| + |ny|` of the curve's world normal (1 for axis-aligned, √2 at 45°),
  so it never has diagonal gaps; it returns that width (or 0), and the
  damping is divided by it so the damping summed across the sheet is the same
  at every angle. The drawn thickness of a partly reflective wall does not
  change its physics.
- **`isThin(o)`**: walls let the rest through; solids absorb it.

### `rasterize(sim, objects)`

1. `sim.resetMedium()`.
2. For each obstacle, and each headlight (its reflector, always reflective),
   write `obstacleCells` into the media. Later objects overwrite earlier ones.
3. `sim.finalizeMedium()`.

Moving obstacles are not rasterised here: the app stamps them on top
afterwards (`paths.stampObstacles`).

## Emitters: `buildElements(sim, objects)`

Replaces `sim.elements`. Each element is `{ cells, w, src, delay, gain, tone? }`:
the driven cell indices, their weights, the source, a time delay in seconds, a
gain, and optionally the single tone it carries.

### Building blocks

- **`blob(sim, px, py)`** (exported for moving sources): a Gaussian patch (σ = 1 cell, radius 2.5) at a point,
  weights normalised to sum to 1.
- **`strip(sim, o, off, L)`**: a strip along local y at local x = `off`,
  Gaussian across (σ = 1), length L, with sin² tapered ends over up to 12 mm
  unless it spans the tank.
- **`beamRows(sim, o, off)`**: the laser's strip at local x = `off`, cut into
  1 mm rows along y, each weighted by `exp(−(y/w₀)²)` (w₀ = width/2) out to
  |y| = 2w₀. Returns `[{ ly, cells, w }]`.
- **`mergeRows(rows)`**: concatenates rows into one element's cells.

### Per source type

| Type | Elements |
|---|---|
| `point`, `headlight` | One blob at the pivot, `gain = POINT_GAIN` (1.5). |
| `array` | One blob per element along local y. `gain = 1.5 × min(1, spacing/12)` so dense arrays behave as a continuous line. Steering: `delay = y·sin(steer)/c`, shifted so the smallest is 0. |
| `linesrc` | Per tone i (skipping silent tones): `g = lineGain(f) = LINE_GAIN × (f·DT)/(15/600)` (`LINE_GAIN` = 0.06; the drive is referenced to cycles per step, so it equals `0.06 × f/15` at the default wave speed and gives the same amplitude at any speed). *Both*: one strip, gain 1.7g. *Forward*: a front strip (gain g) and a rear strip λ/4 behind (gain −g, delay λ/(4c)), each tagged `tone: i`. |
| `path` (carrying a source) | One blob at the carrier's current position, gain 1.5, tagged `mover: o`. `RT.paths.advanceAll()` replaces its cells before every step as the carrier moves. |
| `curvesrc` | One blob per element (`RT.paths.elementPoints`), gain 1.5 each (every element is a full point source). With `phasing: 'steer'`, delay = (element position − pivot) · û / c, where û points at `angle + steer`, shifted so the smallest is 0: elements further along the steering direction fire later. |
| `laser` | Per tone: front rows at x = 0 and rear rows at x = −λ/4, same gains and rear delay as the line source. Collimated: rows merged into one element per strip. Focused: one element per row, delayed by `(R_max − √(F² + y²))/c` so all rows arrive at the focus together (`R_max` = the largest distance). |

### Why the rear strip

Driven inverted and delayed by its own travel time, the rear strip's wave
cancels the front strip's towards −x and adds to it towards +x, giving a
one-sided emitter (about 1% backward leakage). The spacing must be a quarter of
*each tone's* wavelength, which is why multi-tone line sources and lasers build
a strip pair per tone.

### Why the gains

- Point gain 1.5 gives a field of order 1 near a unit-amplitude source.
- A line forcing's plane-wave response falls as 1/f, so line gains scale with
  f/15, keeping the plane wave near 0.8 × amplitude at every frequency.

## Handles: `handles(o)`

Returns the selected object's drag handles in local coordinates:
`{ lx, ly, rotate?, focus?, apply(o, lx, ly, wx, wy) }`. `apply` updates the
record from the pointer's local and world position.

| Type | Handles |
|---|---|
| `line` | Both ends: length and angle together. |
| `linesrc` (custom), `array`, `rxarray` | Both ends (length and angle); rotate dot at local (22, 0). Full-span line sources only get the rotate dot. |
| `box` | Corner (width and height); rotate dot. |
| `circle` | Radius. |
| `lens` | Aperture (top), thickness (side); rotate dot. |
| `parabola` | Rim (aperture), focus (focal length); rotate dot. |
| `headlight` | Rim (aperture), vertex (focal length); rotate dot. |
| `laser` | Both ends of the face (width); focus (focused only); rotate dot behind the housing. |
| `freeform` | Rotate dot only. |
| `path`, `curvesrc`, `curverx` | Delegated to `RT.paths.handles(o)`: line ends, circle radius, pen anchors and their Bézier handles (curve arrays have none at their start, which is the pivot). |

`rotateAt(lx, ly, offset)` (private) makes a rotate handle: the angle becomes
the pointer's direction from the pivot minus `offset`, wrapped into ±180°. The
app snaps angles afterwards if rotation snap is on. Size limits in handles are
loose (up to 2000 mm); the inspector schema is stricter.

## Hit testing: `hit(o, wx, wy, tol)`

- Point sources and receivers: within `max(tol, 4)` of the pivot.
- Arrays, line sources, receiver arrays: within `tol + 2` of the segment.
- Headlight: near the pivot or on the shell.
- Laser: inside the housing rectangle (grown by `tol`).
- Path: within `tol + 2` of the curve, or near its carrier.
- Curve arrays: within `tol + 3` of the curve.
- Obstacles: `insideLocal` with `pad = tol`.

The app converts a 7 px tolerance into cells and ranks candidates (receivers
above sources above obstacles, then newest first).

## Inspector schema: `schema(o)`

Returns field descriptors for [inspector.js](../ui/inspector.js.md):

```js
{ key, label, unit?, min, max, step, showIf? }   // numeric: slider + number box
{ key, label, options: [[value, label], ...], showIf? }   // select
{ key, label, check: true, showIf? }   // checkbox (a boolean)
{ key, label, action: true, showIf? }  // button: calls app[key](o), no stored value
```

Sources have **Pulses** (`pulseMode`: `'auto'` or `'manual'`), shown for the
pulse and chirp waveforms and labelled **Sweeps** for a chirp. In manual
mode **Repeat every** is hidden and the `sendPulse` action is shown, labelled
**Send pulse** or **Send chirp**. The labels are computed from `o.wave` in
`schema()`; a waveform change rebuilds the panel.

Every source ends with **Far-field label** (`farLabel`, default `true` in
`SOURCE_DEFAULTS`), a checkbox shown only while `RT.app` is in the Far-field
workspace. The renderer reads it
in `farFieldInfo()`.

For paths, **Carries** comes first; with a source the source fields follow;
then, while it carries something, **Velocity**, **Speed** (0 to `RT.paths.VMAX`, twice the wave speed),
**Acceleration** (−1000 to 1000 mm/s², acceleration only), **Replay**,
**Direction**, **Radius** for circles, and while it carries an obstacle,
**Obstacle** (shape) with its sizes, then **Material**, **Refr. index** and
**Reflectivity** (the path's kind is then `'obstacle'`).

Curve arrays start with **Sources** / **Receivers** (1–64); sources then have
the source fields, **Phasing** and **Steer to** (±180°); receivers
**Waveforms**; both **Radius** for circles.

Order for other objects: source fields (frequency 3–`FREQ_MAX` (100) Hz,
amplitude 0–3, phase ±180°, waveform, sweep-to and sweep time for chirps,
repeat interval 0.1–6 s for pulses and chirps), then type fields, then
material, index and reflectivity (0–99%) for obstacles, then shape sizes
(freehand: thickness, and Shape when closed), then `angleDeg` (rotation,
±180°) for every type except point, receiver and circle. Size maxima scale with the tank: `big` =
1.5 × the larger side, `D/2`, or 0.8 × `D`. `setTank(W, H)` keeps the module's
copy of the tank size current.

## Extending

- **New parameter**: add it to the type's `defaults()`, to `schema()`, and to
  whatever uses it (emitters, geometry, drawing). Saved scenes pick up the
  default automatically through `restore()`.
- **New type**: see the checklist in the [overview](../../README.md#adding-a-new-object-type-checklist).
- Keep emitter gains calibrated: measure the radiated amplitude in a Node
  harness and compare with the existing sources.
