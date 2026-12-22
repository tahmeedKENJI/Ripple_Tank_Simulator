# Code explanations

A walkthrough of how the simulator's code is organised and how its parts work
together. Keep this in step with the code: when a change alters a structure or
an algorithm described here, update this file in the same commit.

## File layout

```
index.html              page shell; loads the scripts in dependency order
css/style.css           both themes: Midnight on :root, White & Red on body[data-theme='ivory']
fonts/                  Schibsted Grotesk (latin subset) and its licence (OFL.txt)
js/
├── core/
│   ├── constants.js    RT namespace, grid and physical constants, clamp/deg/rad
│   ├── math.js         4x4 matrix helpers for the 3D view (RT.m4)
│   └── simulation.js   the wave solver (RT.Simulation)
├── ui/themes.js        theme colours and RT.applyTheme
├── model/objects.js    object types: geometry, rasterising, emitters, handles, hit tests, inspector schema
├── render/
│   ├── render2d.js     top view: field image, gridlines, objects, handles (RT.Render2D)
│   ├── render3d.js     WebGL2 height field and posts (RT.Render3D)
│   └── scope.js        waveform recorder and panel (RT.Recorder, RT.Scope)
├── ui/presets.js       ready-made layouts (RT.presets)
├── ui/inspector.js     Properties panel and object list (RT.Inspector)
└── ui/app.js           controller: state, tools, pointer and key input, loop, saved state (RT.App)
```

### Why plain scripts

Every file is a plain script wrapped in an IIFE that adds to one global
namespace, `window.RT`. ES modules would not load from `file://` in most
browsers, and the page must work when opened straight from disk. The price is
that load order matters; `index.html` loads them as listed below, and each file
only uses what earlier files defined (or what exists by the time its functions
are called):

`constants → math → simulation → themes → objects → render2d → render3d → scope → presets → inspector → app`

`app.js` creates the single `RT.app` instance on `DOMContentLoaded`.

## Units and coordinates

- One cell is 1 mm. Object positions are in cells (fractional allowed), with x
  to the right and **y pointing down**, origin at the tank's top-left corner.
- Angles are stored in radians (`o.angle`) and shown in degrees. Positive
  angles turn clockwise on screen, because y points down.
- Each object has a local frame: origin at its pivot (`o.x`, `o.y`), rotated by
  `o.angle`. `RT.objects.toLocal` / `toWorld` convert between frames. Shapes
  and handles are defined in local coordinates; sources emit towards local +x.
- Time: one solver step is `DT = 1/600 s`; `sim.time = steps × DT`.

## Data flow

```
            user input (app.js)
                  │ edits plain object records
                  ▼
   app.objects ── objectChanged(o) ──► mediumDirty / elementsDirty flags
                  │
   each frame:    ▼
   rebuild():  rasterize()      → sim media arrays (walls, wave speed, damping)
               buildElements()  → sim.elements (driven cells + delays + gains)
   advance(n): sim.step() × n, recorder.record() after each step
   draw:       render2d / render3d / scope read sim.p and the records
                  │
   every ~1 s: save() → localStorage
```

The objects are the single source of truth. The simulation's media and emitters
are derived from them and rebuilt only when flagged dirty: obstacle and
headlight changes dirty the medium; source changes dirty the emitters.

## core/simulation.js: the solver

### Equations

The 2D wave equation in first-order form:

```
p_t = −κ ∇·v − σ p        κ = (c·dt/dx)², per cell
v_t = −∇p     − σ v
```

`p` (the surface height, drawn and probed) lives at cell centres; `vx` on the
faces between x and x+1; `vy` between y and y+1 (a staggered grid). Each step
updates `v` from the gradient of `p`, then `p` from the divergence of `v`
(leapfrog). In open water, eliminating `v` gives exactly the textbook 5-point
scheme `p_next − 2p + p_prev = κ ∇²p`.

### Media arrays (per cell)

| Array | Meaning |
|---|---|
| `c2` | κ. Open water `C2 = 0.25` (Courant 0.5); refractive cells `C2 / n²`. |
| `wall` | 1 for reflective cells: `p` is pinned to 0 there. |
| `opaque` | Damping rate inside absorbing obstacles, blurred (three passes of a 3-tap box blur) into a short ramp. |
| `mat` | Material id for drawing: 0 water, 1 reflective, 2 opaque, 3 refractive. |

### Damping, PML and coefficients

All damping is applied semi-implicitly: a field damped at rate σ updates as
`f_next = a·f − b·(difference)` with `a = (1 − σ/2)/(1 + σ/2)` and
`b = 1/(1 + σ/2)`. `finalizeMedium()` precomputes `a` and `b` per cell for `p`,
the split parts and both velocity components, so `step()` is just
multiply-adds.

- **Absorbing edge (PML)**: a 30-cell layer (`SPONGE`). σ rises as
  `(depth/L)³` up to `σmax = −(m+1)·c·ln(R)/(2L)` with `R = 1e-5`. Inside the
  layer `p` is split into `px + py`; `px` is damped by the x-profile and driven
  only by `∂vx/∂x`, `py` likewise in y. Each part is damped only along its own
  axis, which is what makes the layer reflectionless. `vx` is damped by the
  x-profile at faces, `vy` by the y-profile.
- **Reflective edge mode**: no PML; the outermost ring of `p` stays 0, which
  acts as a hard wall.
- **Opaque obstacles**: the same σ on `p` and on `v` (averaged onto the faces).
  Equal damping keeps the impedance matched to open water, so waves enter
  instead of reflecting.

### Sources in the step

After the field update, each emitter element adds to the cells it drives:

```
el.acc += RT.signal(el.src, t − el.delay, el.tone) × el.gain
p[cell] += el.acc × w[cell]
```

The running sum `acc` is how a forcing on `u_tt` enters a first-order scheme;
it kept the source calibration identical to the earlier second-order solver.
Inside the PML, half the injection goes to each split part. Wall cells are
never driven.

### Other methods

- `alloc(W, H)` allocates every array; `resize(W, H)` keeps the overlapping
  water (anchored top-left) and seeds the split parts in the new PML.
- `resetMedium()` → open water; obstacles are then rasterised; then
  `finalizeMedium()` blurs, builds the PML and coefficients.
- `clearField()` zeroes the fields, the emitters' accumulators and the step
  count.
- `sample(x, y)` returns a bilinear sample of `p` (receivers use it).

## model/objects.js: objects

### Records and types

An object is a plain record:

```js
{ id, type, kind, name, x, y, angle, ...typeParams }
```

`TYPES` maps each type to its `kind` (`source`, `receiver` or `obstacle`), its
label and a `defaults()` function. Sources also get `freq`, `amp`, `phase`,
`wave`, `repeat`, `tones` and `start` (the time they were switched on);
obstacles get `material` and `n`. `create(type, x, y, opts)` builds a record
with the next id and name; `clone()` duplicates; `restore()` rebuilds a saved
record on top of current defaults.

Names come from counters per kind (S1, R1) and per obstacle shape (Box 1).
Source and receiver colours come from the theme palette by `colorIndex`, so
`recolor()` can repaint them when the theme changes.

### Geometry

- `insideLocal(o, lx, ly, pad)` is the shape test for obstacles (and the
  headlight's reflector shell) in local coordinates.
- `boundRadius(o)` bounds the shape, so rasterising and drawing only visit
  nearby cells.
- `lensGeom` (two intersecting circles) and `parabolaDepth` are shape helpers.

### rasterize(sim, objects)

Resets the medium, then for every obstacle (and every headlight's reflector)
marks the cells inside the shape: `mat`, `wall`, `c2` and `opaque`. Later
objects overwrite earlier ones. Ends with `sim.finalizeMedium()`.

### Signals

`RT.signal(src, t, only)` returns a source's drive at time t: the sum of its
tones (`tonesOf(src)` = main tone plus `src.tones`), or tone `only` alone.

- Continuous: each tone is `amp·sin(2πf·t + phase)` using **absolute** time,
  so equal-frequency sources stay coherent, under one smoothstep ramp lasting
  two periods of the lowest tone from `src.start`.
- Pulse: every `repeat` seconds, a Gaussian-windowed burst per tone, all
  centred at 1.5 periods of the lowest tone, width 0.55 periods of their own.

Because every tone shares the envelope, the per-tone signals add up to the
total exactly.

### Emitters: buildElements(sim, objects)

Turns sources into `sim.elements`, each `{ cells, w, src, delay, gain, tone? }`:

| Source | Elements |
|---|---|
| Point, headlight | One Gaussian blob (σ = 1 cell) at the pivot, gain 1.5. |
| Linear array | One blob per element. Gain scales with spacing (`1.5 × min(1, spacing/12)`) so dense arrays act like a continuous line. Steering is a linear delay across the array. |
| Line source | Per tone: a Gaussian strip along local y with soft ends (unless it spans the tank), gain `0.06 × f/15`. One-sided adds a second strip λ/4 behind, inverted and delayed by λ/(4c). *Both sides* uses one strip at 1.7× gain. |
| Laser | Per tone: the same front/rear strip pair, split into 1 mm rows and weighted by `exp(−(y/w₀)²)` out to 2w₀. Collimated merges the rows into one element per strip; focused keeps them separate, each delayed by `(R_max − √(F² + y²))/c` so all rows arrive at the focus together. |

### Interaction helpers

- `handles(o)` lists the drag handles in local coordinates, each with an
  `apply(o, lx, ly, wx, wy)` that updates the record. Rotate handles wrap the
  angle into ±180°.
- `hit(o, wx, wy, tol)` decides whether a pointer position picks the object.
- `schema(o)` lists the inspector fields: key, label, unit, range and step, or
  a list of options, plus an optional `showIf`. Size limits scale with the
  tank (`setTank`).
- `elementPositions(o)` gives a receiver array's element positions;
  `spanLength(o)` the effective length of a line source or array.

## render/render2d.js: the top view

- **Field image**: each frame, `drawField()` maps every cell's height to a
  colour through a 1024-entry lookup table (`buildLut`), indexed by
  `gain × height`. The table is `tanh`-compressed and runs trough → flat →
  peak. Reflective cells get a fixed dark colour; the hatching of opaque
  obstacles and the tint of refractive ones are drawn in the overlay. The
  result goes into an offscreen canvas, drawn scaled onto the visible one.
- **View transform**: `fit` is the scale that fits the tank; `zoom`, `panX` and
  `panY` adjust it; `toScreen` / screen-to-grid conversions follow. `zoomAt`
  keeps the point under the cursor fixed.
- **Overlay**, in order: gridlines (`drawGrid`, only the visible part), the tank
  rim and PML outline, obstacles (outline, hatching or tint), sources and
  receivers (with halos so they read on any water colour), the selected
  object's pivot and handles, the scale bar, tank-resize grips and the resize
  preview. `withLocal(o, fn)` sets up the object's local frame for drawing.

## render/render3d.js: the 3D view

- A WebGL2 mesh with one vertex per cell, rebuilt when the tank size changes.
  Each frame, the heights (`sim.p`) and, when the medium changed, the material
  ids are uploaded with `bufferSubData`.
- The vertex shader lifts vertices by `tanh(gain × height)` scaled to a display
  height, and raises reflective cells as walls and opaque cells as low blocks; the fragment shader computes normals from screen-space derivatives,
  colours by the same three wave colours, and shades walls, opaque and
  refractive cells.
- Camera: yaw, pitch, distance and a target point; orbit on drag, pan on
  right/middle/Shift-drag, zoom on wheel, reset on double-click.
- Sources and receivers are drawn as vertical posts with caps (several along
  line sources, arrays and receiver arrays).

## render/scope.js: waveforms

- **Recorder**: a ring buffer of `HISTORY = 4096` samples (6.8 s at one sample
  per step) per channel. Each source has one channel (its drive signal); each
  receiver one (the sampled height); each receiver array one per element.
  `sync()` adds and removes buffers as objects change.
- **Scope**: lays out one lane per source and receiver (receiver arrays get a
  taller lane), draws the last `span` seconds, and picks each lane's vertical
  scale from the range mode: auto per lane, shared across receivers, or fixed.
  Receiver arrays draw stacked traces or an image through the wave-colour
  lookup table. Labels go in a left gutter and element numbers in a right
  margin.

## ui/inspector.js: the Properties panel

- `build()` renders a form from `RT.objects.schema(o)`: a select for option
  fields, a range slider plus number box for numeric ones. Sliders apply on
  input; number boxes apply valid values as you type and clamp on change.
  Changing a select rebuilds the form, since it can show or hide rows.
- The rotation field is `angleDeg`, converted to and from `o.angle`; the slider
  snaps through `app.snapAngle`.
- `tonesHtml` / `bindTones` handle the FDM tone rows.
- `refresh()` pushes values back into the form while dragging (skipping the
  field being edited); `buildList()` renders the object list.

## ui/app.js: the controller

- **State**: `sim`, `objects`, `selected`, `tool`, `running`, `speed`, `gain`,
  `scopeSpan`, `scopeRange`, `scopeFixed`, `view`, `colors`, `grid`.
- **Objects**: `add`, `remove`, `duplicate`, `select`, `objectChanged`,
  `clearAll`, `resetWaves`, `loadPreset`.
- **Tank**: `resizeTank(W, H)` clamps, resizes the solver, pulls objects inside
  and rebuilds.
- **Loop**: `frame(now)` accumulates `speed × dt / DT` steps (capped at
  `MAX_STEPS_PER_FRAME`), calls `advance(n)`, draws the visible views and the
  scope, updates the clock and saves state about once a second.
- **Input**: `bindToolbar` (top bar, tank, grid, appearance, presets),
  `bindPanels` (collapse and scope height, kept in `localStorage` under
  `rt.panels`), `bindCanvas` (placing, picking, moving, handles, tank grips,
  zoom and pan), `bindKeys`.
- **Snapping**: `snapPos(v, max, free)` rounds a pivot coordinate to the grid;
  `snapAngle(a, free)` rounds an angle to the interval. `free` is true while
  Alt is held.
- **Saved state**: `snapshot()` serialises the objects (without colour and start
  time) and settings; `save()` writes it to `rt.scene` when it changed;
  `readSaved()`, `applySavedSettings()` (before the toolbar binds) and
  `restoreScene()` bring it back. The theme is kept separately in `rt.theme`.

## ui/themes.js and css/style.css

- Each theme defines wave colours, the source and receiver palettes, canvas
  colours (backgrounds, halos, handles, material styles, fonts), scope colours
  and 3D colours. `RT.applyTheme(name)` sets `RT.theme` and
  `body.dataset.theme`.
- The stylesheet defines Midnight with CSS variables on `:root` and overrides
  them, plus a few rules, under `body[data-theme='ivory']` (White & Red).

## ui/presets.js

Each preset has a label, an optional tank size and `build(W, H)`, which returns
fresh object records laid out for that size.

## Adding a new object type: checklist

1. `objects.js`: entry in `TYPES` with defaults; geometry (`insideLocal`,
   `boundRadius`) for obstacles; emitters in `buildElements` for sources;
   `handles`, `hit` and `schema` entries.
2. `render2d.js`: drawing in `drawObject`.
3. `render3d.js`: posts, if it is a source or receiver with more than one
   point.
4. `scope.js`: its kind label.
5. `index.html` and `app.js`: a tool button and a free key.
6. `app.js` `objectChanged`: whether it dirties the medium.
7. A preset, if it deserves one.
8. Docs: user manual, this file, design process, update notes.
