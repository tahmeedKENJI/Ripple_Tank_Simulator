# js/ui/app.js

[← Overview](../../README.md)

## Purpose

The controller. It owns the application state, creates the simulation, the
renderers, the recorder and the inspector, binds every control and input
event, runs the frame loop, and saves and restores the page state. It is the
only file that wires the DOM to the rest.

## Exports

The `App` class is private; one instance is created on `DOMContentLoaded` and
exposed as `RT.app` (handy in the browser console and in test scripts).

## State

| Property | Default | Meaning |
|---|---|---|
| `sim` | 400 × 250 | The `RT.Simulation`. |
| `objects` | [] | All object records, in creation order. |
| `selected` | null | The selected record. |
| `tool` | `'select'` | Active tool: `'select'` or an object type. |
| `running` | true | Playing or paused. |
| `speed` | 0.1 | Fraction of real time. |
| `stepAcc` | 0 | Fractional steps carried between frames. |
| `gain` | 2.5 | Display gain. |
| `scopeSpan`, `scopeRange`, `scopeFixed` | 0.5, `'auto'`, 0.5 | Waveform panel options. |
| `view` | `'2d'` | `'2d'`, `'3d'` or `'split'`. |
| `colors` | theme's `wave` | Current `{ peak, flat, trough }`. |
| `grid` | `{ step: 10, opacity: 0.25, snap: false, snapRot: false, rotStep: 15 }` | Grid and snapping. |
| `mediumDirty`, `elementsDirty` | true | Rebuild flags. |
| `drag`, `tankDrag` | null | Current pointer drag; live tank-resize preview. |
| `recorder`, `r2d`, `r3d`, `scope`, `inspector` | — | Collaborators. |
| `lastSaved`, `saveTimer` | — | Saved-state bookkeeping. |

## Start-up (constructor)

1. Create the simulation and default state.
2. Read the saved scene and apply its settings first (`applySavedSettings`),
   because the toolbar reads them when it binds.
3. Apply the saved theme (`rt.theme`) and take its wave colours.
4. Create the recorder, renderers, scope and inspector.
5. Bind the toolbar, panels, canvas and keys; listen for window resizes; flag
   a missing WebGL2.
6. Restore the saved scene, or load the Double slit preset.
7. Restore the view and paused state; record the current snapshot; save on
   `pagehide` and when the tab is hidden.
8. Start the frame loop.

## Methods

### Objects

| Method | What it does |
|---|---|
| `add(o)` | Sets a source's `start` to now, appends, flags rebuilds, syncs the recorder, rebuilds the list. |
| `remove(o)` | Removes, deselects if needed, flags both rebuilds, syncs the recorder, rebuilds the panel and list. |
| `duplicate(o)` | `objects.clone`, offset by 15 mm (snapped if on), add, select. |
| `select(o)` | Sets `selected`, rebuilds the panel and list. |
| `objectChanged(o)` | Obstacles and headlights → `mediumDirty`; sources → `elementsDirty`; receiver arrays → recorder sync. Call after any edit to a record. |
| `clearAll()` | Removes everything, resets name counters and waves. |
| `resetWaves()` | Clears the field, sets every source's `start` to 0, clears the recorder. |
| `loadPreset(name)` | Clear, resize to the preset's tank, add its objects, deselect, reset waves. |

### Tank and appearance

| Method | What it does |
|---|---|
| `resizeTank(W, H)` | Clamps to `TANK_MIN`/`TANK_MAX`, resizes the solver and `objects.setTank`, pulls objects inside, flags rebuilds, updates the inputs, resets 2D zoom and the 3D camera, rebuilds the panel (limits follow the tank). |
| `setTheme(name)` | `RT.applyTheme`, saves `rt.theme`, recolours objects, resets wave colours, rebuilds the panel and list, resizes. |
| `setColors(c)` | Merges into `colors`, updates the pickers and the 2D lookup table (3D and scope read `colors` directly). |

### Snapping

| Method | What it does |
|---|---|
| `snapPos(v, max, free)` | Rounds to the nearest grid line when snapping is on and `free` is false (Alt not held); steps back one line if that exceeds `max`; clamps to `[0, max]`. |
| `snapAngle(a, free)` | Rounds an angle to the rotation interval when rotation snap is on. |

Used by placing, moving and duplicating (`snapPos`), and by handle drags, Q/E
and the inspector's rotation slider (`snapAngle`).

### Saved page state

| Method | What it does |
|---|---|
| `snapshot()` | JSON of `{ v: 1, tank, objects (without color and start), names (counters), speed, gain, edges, scopeSpan, scopeRange, scopeFixed, colors, view, running, grid }`. |
| `save()` | Writes the snapshot to `localStorage['rt.scene']` if it differs from `lastSaved`. Storage errors are ignored. |
| `readSaved()` | Parses `rt.scene`; returns null unless `v === 1`. |
| `applySavedSettings(s)` | Validates and applies speed, gain, span, range, fixed value, edges and grid, each clamped or checked against allowed values. |
| `restoreScene(s)` | Clears, resizes, rebuilds every record with `objects.restore` (skipping invalid ones), restores counters, adds them, resets waves, restores the edges menu and colours. Returns false (and leaves an empty tank) if anything throws, so the caller loads the default preset. |

Other keys: `rt.theme` (theme id) and `rt.panels` (collapsed panels, scope
height).

### Loop

| Method | What it does |
|---|---|
| `rebuild()` | Rasterises if `mediumDirty`; builds emitters if `elementsDirty`. |
| `advance(steps)` | `rebuild()`, then `steps` × (`sim.step()`, `recorder.record()`). |
| `frame(now)` | Frame time `dt` (capped at 0.1 s); if running, `stepAcc += speed × dt / DT`, runs the whole steps (at most `MAX_STEPS_PER_FRAME`; surplus is dropped so big tanks slow down rather than spiral), else just rebuilds; draws the visible views and the scope; updates the clock; saves about once a second; schedules the next frame. |

### Views and controls

| Method | What it does |
|---|---|
| `setView(v)` | Updates the buttons and which view containers are hidden, resizes. |
| `setTool(t)` | Highlights the tool, sets the cursor; the lens tool sets the material menu to Refractive. |
| `setRunning(r)` | Updates state and the Play button. |
| `resize()` | Resizes the 2D view, 3D view and scope. |
| `bindToolbar()` | Binds the top bar (playback, views, speed with its log mapping `0.01 × 100^(v/100)`, gain, edges, span, range), tools, tank inputs and Fit to view, grid and snap controls, zoom buttons, colour pickers and Reset, theme and preset menus. Also blurs buttons after clicks so Space never presses them. |
| `bindPanels()` | Collapse buttons and the scope grip; remembers state in `rt.panels`; defines `togglePanel(name)`. |

### Pointer input (2D canvas): `bindCanvas()`

| Event | Behaviour |
|---|---|
| wheel | Zoom about the pointer (pinch arrives as ctrl+wheel, with a larger factor). |
| dblclick | On empty water with the Select tool: fit the view. |
| pointerdown | Blurs any focused control. Middle button: start panning. Right button: delete the object under the pointer. Placing tool: create an object at the (snapped) point, select it, keep the tool only with Shift, and start moving it. Select tool, in priority order: a handle of the selected object, a tank grip, an object (select and start moving, remembering the grab offset), or empty water (deselect; start panning if zoomed in). |
| pointermove | No drag: update hover and cursor. Panning: `panBy`. Tank grip: update the preview size. Moving: set the pivot to pointer minus grab offset, snapped. Handle: `apply` it, then snap the angle if it changed. Then `objectChanged` and `inspector.refresh()`. |
| pointerup / cancel | Apply a tank resize, restore the cursor after panning, or rebuild the panel after an edit. |

Helpers: `pointerGrid(e)` (event → tank cells), `pick(gx, gy)` (topmost hit:
receivers, then sources, then obstacles, newest first; tolerance 7 px),
`pickHandle(e)` (nearest handle within 10 px), `pickTankGrip(e)` (corner wins
over edges).

### Keys: `bindKeys()`

Ignored while an input, select or textarea has focus.

| Key | Action |
|---|---|
| Space | Play / pause |
| Delete, Backspace | Delete the selection |
| Escape | Select tool, deselect |
| Ctrl/Cmd+D | Duplicate |
| Q / E | Rotate by 5° (or the snap interval), wrapped to ±180°, snapped; not for point sources and receivers |
| V P W A H K R Y L B X C N | Tools (see the map in the code) |
| 0, + / =, - | Fit, zoom in, zoom out |
| [ ] \ | Toggle the tools, Properties and waveform panels |
| 1 2 3 | 2D, 3D, split |

## Pitfalls

- Always call `objectChanged(o)` after editing a record, or the simulation
  will not see the change.
- Settings that must survive a refresh need three places: `snapshot()`,
  `applySavedSettings()` (validated), and the control's initial value in
  `bindToolbar()`.
- Free keys for new tools: check the key map in `bindKeys()` and the button
  titles in `index.html`.
