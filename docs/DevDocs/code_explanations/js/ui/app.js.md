# js/ui/app.js

[← Overview](../../README.md)

## Purpose

The controller. It owns the application state, including the three
workspaces, the selection and the extra viewports; creates the simulation,
the renderers, the recorder, the far-field engine and the inspector; defines
the menus and binds the ribbon, tools panel, dialogs and every input event
(placing, selecting, moving, drawing curves); runs the frame loop; handles
presets (built-in, saved, files) and restoring defaults; and saves and
restores the page state. It is the only file that wires the DOM to the rest.

## Exports

The `App` class is private; one instance is created on `DOMContentLoaded` and
exposed as `RT.app` (handy in the browser console and in test scripts).

## Module constants

| Name | Meaning |
|---|---|
| `WORKSPACES` | `tank` (label Stationary, 400 × 250, Double slit), `doppler` (Doppler, 600 × 320, Passing source), `farfield` (Far field, 900 × 700, Phased array). |
| `WS_ORDER` | `['tank', 'doppler', 'farfield']`: menu order, and the order of the keys in `data-keys`. |
| `COMMON_KEYS` | Key → tool shared by every workspace: V M O D (select, box select, lasso, delete), P W A H K I (sources), R Y T (detectors), B X N U (parabola, box, lens, freehand). |
| `TOOL_KEYS` | Per workspace: `COMMON_KEYS` plus L and C for the obstacle line and circle (Stationary, Far field); in the Doppler workspace L C G F draw paths and the obstacle line and circle move to upper-case `L` and `C` (Shift+L, Shift+C). Keys are looked up exactly first, then lower-cased. |
| `DRAW_TOOLS` | Tools that draw a curve: `{ target, shape }`. Paths: `dline`, `dcircle`, `pen`, `free` (target `path`). `freeform` (target `freeform`, shape `free`). `curvesrc`, `curverx` (shape `null`: they use `app.curveShape`). |
| `SHAPE_HINTS`, `TOOL_HINTS` | Text shown in `#drawHint` for each curve shape and for the selection, delete and drawing tools. |
| `insidePolygon(x, y, pts)` | Even-odd point-in-polygon test for the lasso. |

## State

| Property | Default | Meaning |
|---|---|---|
| `sim` | 400 × 250 | The `RT.Simulation`, shared by every workspace. |
| `ws` | `'tank'` | Active workspace. |
| `spaces` | — | `{ tank, doppler, farfield }`, each `{ objects, tank: [W, H], visited }`. The active workspace's `objects` and size live in `app.objects` and `sim` while it is active. |
| `objects` | [] | The active workspace's object records. |
| `selection` | [] | Selected records. Getter `selected` returns the one object when exactly one is selected, else null. |
| `tool` | `'select'` | Active tool: `'select'`, `'boxsel'`, `'lasso'`, `'delete'`, a draw tool, or an object type. |
| `curveShape` | `'line'` | Shape the "on a curve" tools draw: `line`, `circle`, `pen`, `free`. |
| `running`, `speed`, `stepAcc`, `gain` | true, 0.1, 0, 2.5 | Playback. |
| `waveSpeed` | 300 | Open-water wave speed (mm/s), shared by every workspace. |
| `scopeSpan`, `scopeRange`, `scopeFixed` | 0.5, `'auto'`, 0.5 | Waveform panel options. |
| `view` | `'2d'` | `'2d'`, `'3d'` or `'split'` (the main view). |
| `viewports` | [] | Extra viewports: `{ type: '2d' / 'beam', el, canvas, view, sync? }` (at most two). |
| `colors` | theme's `wave` | Current `{ peak, flat, trough }`. |
| `grid` | `{ show: true, step: 10, opacity: 0.25, snap: false, snapRot: false, rotStep: 15 }` | Grid and snapping. |
| `beam` | `{ auto: true, freq: 15, overlay: false, scale: 'db' }` | Beam pattern: frequency follows the sources (`auto`) or is fixed; the overlay on the tank; the plot scale. |
| `farfield`, `beamPattern`, `beamClock` | — | The `RT.FarField` engine, the latest pattern, and the time since it was computed. |
| `draft` | null | The curve being drawn: `{ shape, target, … }`. |
| `cursor` | null | Where a draw tool will put its next point: `{ x, y, snapped, view }`. |
| `marquee`, `lasso`, `lassoAdd` | null | Box-select rectangle; lasso outline; whether Shift was held. |
| `mediumDirty`, `elementsDirty` | true | Rebuild flags. |
| `drag`, `tankDrag` | null | Current pointer drag; live tank-resize preview. |
| `r2d`, `mainR2d` | — | `mainR2d` is the main 2D view; `r2d` is the 2D view the pointer is using (the main one or an extra viewport's), set at the start of each pointer event. |
| `recorder`, `r3d`, `scope`, `inspector`, `menubar` | — | Collaborators. |
| `lastSaved`, `saveTimer`, `noSave` | — | Saved-state bookkeeping; `noSave` stops saving while restoring defaults. |

## Start-up (constructor)

1. Create the simulation, empty workspaces and default state.
2. Read the saved scene and apply its settings first (`applySavedSettings`),
   because the controls read them when they bind.
3. Load the custom theme colours (`rt.custom`), apply the saved theme
   (`rt.theme`), set `body[data-ws]`, take the theme's wave colours.
4. Create the recorder, renderers, scope and inspector.
5. Fill the icons, start the tooltips and dialogs, build the menu bar from
   `menuDefinition()`, bind the ribbon, tools panel, dialogs, panels, the main
   canvas and keys; listen for window resizes; flag a missing WebGL2.
6. Restore the saved workspaces, or enter Stationary with the Double slit
   preset.
7. Restore the view, the extra viewports and the paused state; record the
   current snapshot; save on `pagehide` and when the tab is hidden.
8. Start the frame loop.

## Objects

| Method | What it does |
|---|---|
| `add(o)` | Sets a source's `start` to now, appends, flags rebuilds, syncs the recorder, rebuilds the list. |
| `removeMany(list)` | Removes the objects, drops them from the selection and hover, flags both rebuilds, syncs the recorder, rebuilds the panel and list. `remove(o)` is a one-object shortcut. |
| `cloneOffset(o)` | `objects.clone`, offset by 15 mm (snapped if on). |
| `duplicate(o)` | Clone one object, add it, select it. |
| `duplicateSelection()` | Clone every selected object; the copies become the selection. |
| `objectChanged(o)` | Obstacles and headlights → `mediumDirty`; sources → `elementsDirty`; receiver arrays and receivers on a curve → recorder sync. Curves (paths, curve arrays) → `syncPathKind`, `paths.invalidate`, `elementsDirty`, recorder sync, and `mediumDirty` when a path carries (or carried) an obstacle, so it is re-stamped. Call after any edit to a record. |
| `clearAll()` | Empties the active workspace, resets name counters and waves. |
| `resetWaves()` | Clears the field, sets every source's `start` to 0, puts path carriers back at their start and re-stamps moving obstacles there, clears the recorder and the far-field average. |
| `setWaveSpeed(c)` | Calls `RT.setWaveSpeed` (clamps to 50–1000 mm/s). If the speed changed: drops and re-creates the recorder's buffers (the history length changed), flags `elementsDirty`, resets the waves and rebuilds the panel. Always refreshes the controls. |
| `showWaveSpeed()` | Sets the slider and number box and rewrites `#waveField`'s tooltip: the highest frequency with at least `MIN_CELLS_PER_WAVE` cells per wavelength (or "every frequency up to 100 Hz") and the path speed limit. |
| `loadPreset(name)` | Clear, resize to the preset's tank, add its objects, deselect, reset waves. |

## Selection

| Method | What it does |
|---|---|
| `selected` (getter) | The single selected object, or null. Handles and the full Properties form use it. |
| `isSelected(o)` | Membership test; the renderers and scope use it to highlight. |
| `select(o)` | Select one object (or none). |
| `setSelection(list)` | Replace the selection (duplicates removed); rebuild the panel and list. Edit › Select all and Ctrl+A pass every object. |
| `toggleSelect(o)` | Add or remove one object (Shift+click). |
| `finishMarquee()` | Select the objects whose pivots lie in the box (adding to the selection if Shift was held at the start). |
| `finishLasso()` | Same for the lasso polygon (needs at least three points). |

## Workspaces

| Method | What it does |
|---|---|
| `enterWorkspace(ws)` | Make `ws` active without storing the current one: cancel any drawing, close the extra viewports (`closeViewports`) and open the new workspace's (`spaces[ws].viewports`), point `objects` at its list, clear the selection and hovers, set `body[data-ws]` and `#wsBadge`, retitle tool buttons whose key differs per workspace (`data-keys`, three keys in `WS_ORDER`; original title kept in `data-base`), drop a path tool outside the Doppler workspace, resize the tank, invalidate curves, flag rebuilds, reset waves, sync the recorder, select the Select tool, rebuild the panel. |
| `setWorkspace(ws)` | Store the current workspace's objects and size in `spaces`, then `enterWorkspace(ws)`. On the first visit to an empty workspace, load its default preset; on the first visit to the far-field workspace, also add a beam pattern viewport if there is none. |
| `workspacePresets()` | `[key, preset]` pairs for the active workspace (by the preset's `ws`, default `'tank'`). |

## Presets and defaults (File menu)

A user preset is one workspace's tank: `{ v: 1, app: 'ripple-tank', name, ws, tank, objects }`.

| Method | What it does |
|---|---|
| `presetRecord(name)` | This workspace as a preset: objects deep-copied without `color`, `start` and `id`. |
| `userPresets()`, `storeUserPresets(list)` | Read and write `localStorage['rt.presets']` (invalid entries skipped; storage errors return false). |
| `saveUserPreset(name)` | Store this workspace under `name`, replacing a preset of the same name and workspace. |
| `deleteUserPreset(name, ws)` | Remove one. |
| `downloadPreset(name)` | Save the record as `<name>.rtpreset.json` (a Blob and a temporary link). |
| `applyPresetRecord(rec)` | Load a preset record: switch to its workspace if needed (marking it visited), clear it, resize, rebuild the objects with `objects.restore` (without their ids, so they get fresh ones), continue the name counters after them, add them, reset the waves. Returns false for something that is not a preset. |
| `loadPresetFile()` | Opens `#presetFile`, parses the chosen file and applies it; shows a message if it is not a preset. |
| `restoreDefaults()` | Asks (`RT.dialogs.confirm`); then sets `noSave`, removes `rt.scene` and `rt.panels`, and reloads. The theme, custom colours and `rt.presets` are kept. |
| `openSavePreset()` | Opens `#dlgSavePreset` with a default name for the workspace. |

## Appearance

| Method | What it does |
|---|---|
| `setTheme(name)` | `RT.applyTheme`, saves `rt.theme`, recolours objects in every workspace, resets wave colours, updates the custom pickers, rebuilds the panel and list, resizes. |
| `showCustomTheme()` | Shows `#customTheme` (in the colours dialog) for the Custom theme, fills its pickers and writes the contrast readout (adding the `warn` class below 4.5:1). |
| `setColors(c)` | Merges into `colors`, updates the pickers and every 2D view's lookup table (3D and scope read `colors` directly). |
| `openColors()` | Refreshes and opens `#dlgColors`. |

The custom pickers call `RT.setCustomColors`, save `rt.custom`, then
`setTheme('custom')` so everything is regenerated.

## Snapping

| Method | What it does |
|---|---|
| `snapPos(v, max, free)` | Rounds to the nearest grid line when snapping is on and `free` is false (Alt not held); steps back one line if that exceeds `max`; clamps to `[0, max]`. |
| `snapAngle(a, free)` | Rounds an angle to the rotation interval when rotation snap is on. |
| `drawPoint(gx, gy, e)` | A snapped (unless Alt) point inside the tank, for drawing. |
| `toggleGrid(key)` | Flips `grid.show`, `grid.snap` or `grid.snapRot` and refreshes the ribbon. |

Used by placing, moving, duplicating and drawing (`snapPos`, `drawPoint`), and
by handle drags, Q/E and the inspector's rotation slider (`snapAngle`).

## Drawing curves

| Method | What it does |
|---|---|
| `drawDown(tool, gx, gy, e)` | Starts a draft for the tool's target and shape (`DRAW_TOOLS`, `curveShape` for curve arrays). Line: `{ a, b }` from the snapped point. Circle: `{ c, r: 0 }`. Free: `{ pts }` starting at the snapped point. Pen: adds a snapped anchor to the current pen draft of the same target (creating it if needed); clicking within 9 px of the first anchor when there are at least three closes the curve and finishes. `keep` remembers Shift. |
| `drawMove(gx, gy, e)` | Line: move the end (snapped). Circle: set the radius (snapped to the grid step when snapping). Free: append a point every 0.8 mm (not snapped). Pen while dragging: set the new anchor's out handle to the drag and mirror it as the in handle (ignored under 1.5 mm, so a click makes a corner). |
| `drawUp()` | Line, circle, free: create the object if it is long enough (3 mm). A freehand stroke's last point is snapped (unless Alt was held), then the stroke is simplified (0.6 mm). A freehand obstacle whose end is within max(8 mm, 8% of its length) of its start, with at least four points, is closed (its last point dropped). Pen: stop dragging, keep drafting. |
| `finishPen()` | Merges anchors closer than 1.5 mm (a double-click adds two), then creates the object if it has at least two anchors. |
| `createDrawn(d)` | By target: `freeform` → an obstacle centred on the stroke's bounding box, with the material menu's material; `curvesrc` / `curverx` → `paths.fromDrawing(d, 'start')`; `path` → `paths.fromDrawing(d)`. Then add, select, and return to the Select tool unless Shift was held. |
| `cancelDraft()` | Drop the draft (tool change, Esc, right-click, workspace switch). |

## Saved page state

| Method | What it does |
|---|---|
| `snapshot()` | JSON `{ v: 2, ws, spaces: { tank, doppler, farfield: { tank, objects, visited, viewports } }, names, speed, gain, edges, waveSpeed, scopeSpan, scopeRange, scopeFixed, colors, view, running, grid, beam, curveShape }`. `viewports` is per workspace (types, `'2d'` / `'beam'`); `restoreScene` gives an older save's single top-level list to the workspace that was open, and drops a beam viewport outside Far field. Objects are saved without `color` and `start`; polylines, movers and the far-field average are not saved. |
| `save()` | Writes the snapshot to `localStorage['rt.scene']` if it differs from `lastSaved` (skipped while `noSave`). Storage errors are ignored. |
| `readSaved()` | Parses `rt.scene`; accepts `v: 1` or `v: 2`. |
| `applySavedSettings(s)` | Validates and applies speed, gain, span, range, fixed value, edges, wave speed (through `RT.setWaveSpeed`, before the recorder and scope are created, so they get the right history length), grid (including `show`), beam settings and curve shape. |
| `restoreScene(s)` | Builds every workspace (a missing one starts empty and unvisited; a `v: 1` save becomes Stationary), rebuilding every record with `objects.restore` (skipping invalid ones), restores counters, enters the saved workspace, restores the edges buttons and colours. Returns false if anything throws, so the caller loads the default. |

Other keys: `rt.theme` (theme id), `rt.custom` (custom colours), `rt.panels`
(collapsed panels, scope height, side panel widths) and `rt.presets` (saved
presets).

## Loop

| Method | What it does |
|---|---|
| `rebuild()` | Resets the far-field average if anything is dirty; rasterises if `mediumDirty` (then re-stamps moving obstacles); builds emitters if `elementsDirty`. |
| `beamWanted` (getter) | True in the Far-field workspace when a beam viewport is open or the overlay is on; always false in other workspaces (far-field features stay in their workspace). |
| `beamFreq()` | The beam pattern's frequency: with `auto`, the selected source's (or the first source's) main frequency; else `beam.freq`. |
| `advance(steps)` | `rebuild()`, set the far-field frequency if wanted, then `steps` × (`paths.advanceAll`, `sim.step()`, `recorder.record()`, `farfield.accumulate()` if wanted). |
| `frame(now)` | Asks for the next frame first, then runs `frameBody(now)` inside `try`/`catch`: an error is logged to the console once (per distinct message) and kept in `lastError`, and the animation goes on. Before this, one throwing object stopped the loop for good, and the page looked frozen. The tests fail on any `lastError`. |
| `frameBody(now)` | Frame time `dt` (capped at 0.1 s); if running, `stepAcc += speed × dt / DT`, runs the whole steps (at most `MAX_STEPS_PER_FRAME`; surplus dropped so big tanks slow down rather than spiral) and refreshes the panel when a path is selected (live speed); else just rebuilds. Every 0.3 s, if wanted, recomputes `beamPattern` (keeping the last one while a new average has nothing yet). Draws the main view(s), every extra viewport and the scope, updates the clock, saves about once a second. |

## Views, viewports and controls

| Method | What it does |
|---|---|
| `views2d()` | The main 2D view and every extra 2D viewport's renderer. |
| `setView(v)` | Shows or hides the main 2D and 3D views, resizes. |
| `addViewport(type)` | Appends an extra viewport (`.view.extra`, at most two per workspace) with a title bar. A `'beam'` viewport is refused outside the Far-field workspace. `'2d'`: a new `RT.Render2D` with the current wave colours, bound with `bindCanvas`, and a Fit button. `'beam'`: an `RT.BeamView` with controls for Auto, the frequency and the scale, kept in step with the app every 0.5 s (`sync`). Resets the far-field average and resizes. |
| `removeViewport(vp)` | Removes it (the pointer's view falls back to the main one if needed). |
| `setTool(t)` | Cancels a draft if the tool changes, clears the cursor, highlights the tool's buttons, sets the cursor on every 2D view, shows the tool's hint (the curve shape's hint for curve arrays); the lens tool sets the material menu to Refractive. |
| `closeViewports()` | Removes every extra viewport's pane (on a workspace switch); the list of types stays in `spaces[ws].viewports`. |
| `sendPulse(o)` | Properties › Send pulse: `objects.trigger(o, sim.time)`. While paused the pulse waits for Play. `resetWaves()` clears every source's triggers. |
| `addViewport` / `removeViewport` / beam overlay toggle | Each also calls `inspector.refresh()`, since the source's Far-field label row shows only while a beam pattern does (or in the Far-field workspace). |
| `setCurveShape(shape)` | Sets `curveShape`, highlights both curve rows, refreshes the hint. Clicking a row's shape also calls `setTool` with the row's `data-for` tool. |
| `setRunning(r)` | Updates state and the Play button's icon, tooltip and label. |
| `setEdges(e)`, `showEdges()` | Set the edge mode (flagging `mediumDirty`) and highlight the ribbon button. |
| `fitTank()` | Reshape the tank to the main 2D view's aspect ratio, keeping its area. |
| `resize()` | Resizes every 2D view, the 3D view, beam viewports and the scope. |
| `bindRibbon()` | Playback, speed (log mapping `0.01 × 100^(v/100)`), gain, edges, span and range, wave speed (slider on `input`, box on `change`), tank size and Fit, grid controls (`showGrid()` keeps them in step), the main view's zoom control. Copies each `data-tip` into `aria-label`. Blurs buttons after clicks (outside menus and dialogs) so Space never presses them. |
| `bindToolsPanel()` | Tool buttons and the curve shape picker. |
| `bindDialogs()` | The save preset dialog (Save in this browser, Download file, Enter), the colour pickers, and the shortcuts dialog's content. |
| `shortcutsHtml()` | The shortcuts dialog's tables (General, Editing, Create, Mouse). |
| `menuDefinition()` | The menus for `RT.MenuBar` (see below). |
| `bindPanels()` | Collapse buttons, the scope grip and the side panel grips; remembers state in `rt.panels`; defines `togglePanel(name)`. A side grip drags the panel's width, written as the CSS variable `--w` on the panel so the collapsed rule (30 px) still wins. Widths clamp to 170–440 px (tools) and 240–620 px (inspector), and to leave 360 px for the stage. Double-click resets. Collapsing a panel hides its grip. |

### The menus

`menuDefinition()` returns `File`, `Edit`, `View`, `Create`, `Workspace`,
`Preferences` and `Help`, each with an `items` function, so check marks
(current tool, view, workspace, theme, material, gridlines, panels),
disabled states (empty selection, Paths outside the Doppler workspace, two
viewports already) and lists (this workspace's built-in and saved presets)
are read when the menu opens. The tool items are radio items that call
`setTool`; the curve items also set `curveShape`. Shortcut texts in `key`
match `bindKeys` (the obstacle line and circle show Shift+ in the Doppler
workspace).

`menuDefinition()` itself runs only once, when the menu bar is built. So
anything that depends on state must be read inside an `items` (or `sub`)
function, never in a variable at the top of `menuDefinition()`: the
workspace test for Paths was once such a variable, which left Paths disabled
in the Doppler workspace. `isDoppler()` is now a function called when the
menu opens.

## Pointer input (2D views): `bindCanvas(c, view)`

Bound once for the main canvas and once per extra 2D viewport. Each handler
first sets `this.r2d = view` (a drag stays with the view it started in), so
all the helpers below work in whichever view the pointer is in.

| Event | Behaviour |
|---|---|
| wheel | Zoom about the pointer (pinch arrives as ctrl+wheel, with a larger factor). |
| dblclick | While drawing with the pen shape: finish. Select tool on empty water: fit the view. |
| pointerdown | Blurs any focused control. Middle: pan. Right: cancel a draft, else delete the object under the pointer. Then by tool: **draw tools** → `drawDown`; **delete** → delete the object under the pointer and start an erase drag; **box select** / **lasso** → start the shape; **object types** → create at the (snapped) point, select, keep the tool only with Shift, start moving it. **Select**, in priority order: a handle of the single selected object; a tank grip; an object (Shift toggles it in the selection; otherwise select it unless already selected, and start a group move led by it, remembering the grab offset); empty water (deselect unless Shift; pan if zoomed in). |
| pointermove | With a draw tool: update `cursor` (snapped point, and whether it snapped). No drag: hover (Select and Delete tools), the pen's rubber band (to the snapped cursor), the pointer shape. Pan; tank grip preview; erase; marquee corner; lasso point (every 3 px); draw (`drawMove`). Move: the lead object's pivot follows the pointer, snapped; every selected object moves by the same amount. Handle: `apply`, then snap the angle if it changed. Then `objectChanged` and `inspector.refresh()`. |
| pointerup / cancel | Finish the tank resize, pan, marquee, lasso or drawing; rebuild the panel after a move or handle drag. |
| pointerleave | Clear this view's hover and, if it is this view's, the cursor. |

Helpers: `pointerGrid(e)`, `pick(gx, gy)` (topmost hit: receivers, then
sources, then paths, then obstacles, newest first; 7 px tolerance),
`pickHandle(e)` (nearest handle within 10 px), `pickTankGrip(e)`.

## Keys: `bindKeys()`

Ignored while an input, select or textarea has focus, a dialog is open, a
menu is open, or focus is in the menu bar.

| Key | Action |
|---|---|
| Ctrl/Cmd+S | Save preset dialog |
| Ctrl/Cmd+A | Select every object |
| ? | Shortcuts dialog |
| Enter, Backspace/Delete (pen draft) | Finish the curve; remove the last anchor (cancelling when none remain). |
| Space | Play / pause |
| Delete, Backspace | Delete the selection |
| Escape | Cancel a draft; otherwise Select tool and deselect |
| Ctrl/Cmd+D | Duplicate the selection |
| Q / E | Rotate each selected object by 5° (or the snap interval), wrapped to ±180°, snapped; not point sources and receivers |
| Tool letters | Looked up in `TOOL_KEYS[ws]` |
| 0, + / =, - | Fit, zoom in, zoom out (the view last used) |
| [ ] \ | Toggle the tools, Properties and waveform panels |
| 1 2 3 | 2D, 3D, split |

## Pitfalls

- Always call `objectChanged(o)` after editing a record, or the simulation
  will not see the change.
- `app.objects` is replaced (not mutated) by `removeMany` and `clearAll`;
  `setWorkspace` copies it back into `spaces` before switching.
- Settings that must survive a refresh need three places: `snapshot()`,
  `applySavedSettings()` (validated), and the control's initial value in
  `bindRibbon()` (or wherever the control is bound).
- `this.r2d` changes with the pointer; use `this.mainR2d` for things that
  belong to the main view (its zoom buttons, Fit tank to view).
- New tool keys go into `COMMON_KEYS` or one workspace's `TOOL_KEYS`; the same
  letter can mean different tools in different workspaces. For a button
  whose key differs, give it `data-keys` (three keys, in `WS_ORDER`) instead
  of a key in its title, and use `obKey`-style labels in the Create menu.
- Never cache `K.DT` or `K.C_CELLS` across frames: `setWaveSpeed` changes them.
