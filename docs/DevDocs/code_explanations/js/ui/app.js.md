# js/ui/app.js

[← Overview](../../README.md)

## Purpose

The controller. It owns the application state, including the two workspaces
and the selection; creates the simulation, the renderers, the recorder and the
inspector; binds every control and input event (placing, selecting, moving,
drawing paths); runs the frame loop; and saves and restores the page state. It
is the only file that wires the DOM to the rest.

## Exports

The `App` class is private; one instance is created on `DOMContentLoaded` and
exposed as `RT.app` (handy in the browser console and in test scripts).

## Module constants

| Name | Meaning |
|---|---|
| `WORKSPACES` | `tank` and `doppler`: label, default tank size (400 × 250, 600 × 320) and default preset. |
| `TOOL_KEYS` | Key → tool, per workspace. V, M, O, D (select, box select, lasso, delete) are in both. The obstacle tools are in both too, but in the Doppler Zone Line and Circle are on the upper-case keys `L` and `C` (Shift+L, Shift+C), since plain `l` and `c` draw paths there. Keys are looked up exactly first, then lower-cased. |
| `DRAW_TOOLS` | Doppler Zone draw tools → path shape: `dline` → line, `dcircle` → circle, `pen`, `free`. |
| `TOOL_HINTS` | Text shown in `#drawHint` while a selection or drawing tool is active. |
| `insidePolygon(x, y, pts)` | Even-odd point-in-polygon test for the lasso. |

## State

| Property | Default | Meaning |
|---|---|---|
| `sim` | 400 × 250 | The `RT.Simulation`, shared by both workspaces. |
| `ws` | `'tank'` | Active workspace. |
| `spaces` | — | `{ tank, doppler }`, each `{ objects, tank: [W, H], visited }`. The active workspace's `objects` and size live in `app.objects` and `sim` while it is active. |
| `objects` | [] | The active workspace's object records. |
| `selection` | [] | Selected records. Getter `selected` returns the one object when exactly one is selected, else null. |
| `tool` | `'select'` | Active tool: `'select'`, `'boxsel'`, `'lasso'`, `'delete'`, a draw tool, or an object type. |
| `running`, `speed`, `stepAcc`, `gain` | true, 0.1, 0, 2.5 | Playback. |
| `scopeSpan`, `scopeRange`, `scopeFixed` | 0.5, `'auto'`, 0.5 | Waveform panel options. |
| `view` | `'2d'` | `'2d'`, `'3d'` or `'split'`. |
| `colors` | theme's `wave` | Current `{ peak, flat, trough }`. |
| `grid` | `{ step: 10, opacity: 0.25, snap: false, snapRot: false, rotStep: 15 }` | Grid and snapping. |
| `draft` | null | The path being drawn (Doppler Zone). |
| `marquee`, `lasso`, `lassoAdd` | null | Box-select rectangle; lasso outline; whether Shift was held. |
| `mediumDirty`, `elementsDirty` | true | Rebuild flags. |
| `drag`, `tankDrag` | null | Current pointer drag; live tank-resize preview. |
| `recorder`, `r2d`, `r3d`, `scope`, `inspector` | — | Collaborators. |
| `lastSaved`, `saveTimer` | — | Saved-state bookkeeping. |

## Start-up (constructor)

1. Create the simulation, empty workspaces and default state.
2. Read the saved scene and apply its settings first (`applySavedSettings`),
   because the toolbar reads them when it binds.
3. Load the custom theme colours (`rt.custom`), apply the saved theme
   (`rt.theme`), set `body[data-ws]`, take the theme's wave colours.
4. Create the recorder, renderers, scope and inspector.
5. Bind the toolbar, panels, canvas and keys; listen for window resizes; flag
   a missing WebGL2.
6. Restore the saved workspaces, or enter the Ripple tank with the Double slit
   preset.
7. Restore the view and paused state; record the current snapshot; save on
   `pagehide` and when the tab is hidden.
8. Start the frame loop.

## Objects

| Method | What it does |
|---|---|
| `add(o)` | Sets a source's `start` to now, appends, flags rebuilds, syncs the recorder, rebuilds the list. |
| `removeMany(list)` | Removes the objects, drops them from the selection and hover, flags both rebuilds, syncs the recorder, rebuilds the panel and list. `remove(o)` is a one-object shortcut. |
| `cloneOffset(o)` | `objects.clone`, offset by 15 mm (snapped if on). |
| `duplicate(o)` | Clone one object, add it, select it. |
| `duplicateSelection()` | Clone every selected object; the copies become the selection. |
| `objectChanged(o)` | Obstacles and headlights → `mediumDirty`; sources → `elementsDirty`; receiver arrays → recorder sync. Paths → `syncPathKind` (what they carry sets their kind), `paths.invalidate`, `elementsDirty`, recorder sync. Call after any edit to a record. |
| `clearAll()` | Empties the active workspace, resets name counters and waves. |
| `resetWaves()` | Clears the field, sets every source's `start` to 0, puts path carriers back at their start, clears the recorder. |
| `setWaveSpeed(c)` | Calls `RT.setWaveSpeed` (clamps to 50–1000 mm/s). If the speed changed: drops and re-creates the recorder's buffers (the history length changed), flags `elementsDirty` (quarter-wave spacings, delays and line gains depend on the speed), resets the waves and rebuilds the panel (wavelengths, warning, path speed limit). Always refreshes the controls. Shared by both workspaces; the other workspace picks it up when entered (its waves reset then anyway). |
| `showWaveSpeed()` | Sets the slider and number box and writes `#waveInfo`: the highest frequency with at least `MIN_CELLS_PER_WAVE` cells per wavelength (or "every frequency up to 100 Hz") and the path speed limit. |
| `loadPreset(name)` | Clear, resize to the preset's tank, add its objects, deselect, reset waves. |

## Selection

| Method | What it does |
|---|---|
| `selected` (getter) | The single selected object, or null. Handles and the full Properties form use it. |
| `isSelected(o)` | Membership test; the renderers and scope use it to highlight. |
| `select(o)` | Select one object (or none). |
| `setSelection(list)` | Replace the selection (duplicates removed); rebuild the panel and list. |
| `toggleSelect(o)` | Add or remove one object (Shift+click). |
| `finishMarquee()` | Select the objects whose pivots lie in the box (adding to the selection if Shift was held at the start). |
| `finishLasso()` | Same for the lasso polygon (needs at least three points). |

## Workspaces

| Method | What it does |
|---|---|
| `enterWorkspace(ws)` | Make `ws` active without storing the current one: cancel any drawing, point `objects` at its list, clear the selection, set `body[data-ws]` and the switch buttons, retitle shared tool buttons whose key differs per workspace (`data-keys="tank key|doppler key"`, original title kept in `data-base`), resize the tank to its size, invalidate paths, flag rebuilds, reset waves, sync the recorder, refill the preset menu, select the Select tool, rebuild the panel. |
| `setWorkspace(ws)` | Store the current workspace's objects and size in `spaces`, then `enterWorkspace(ws)`. On the first visit to an empty workspace, load its default preset. |
| `fillPresets()` | Fill `#preset` with the presets whose `ws` (default `'tank'`) matches. |

## Appearance

| Method | What it does |
|---|---|
| `setTheme(name)` | `RT.applyTheme`, saves `rt.theme`, recolours objects in both workspaces, resets wave colours, shows or hides the custom pickers, rebuilds the panel and list, resizes. |
| `showCustomTheme()` | Shows `#customTheme` for the Custom theme, fills its pickers and writes the contrast readout (adding the `warn` class below 4.5:1). |
| `setColors(c)` | Merges into `colors`, updates the pickers and the 2D lookup table (3D and scope read `colors` directly). |

The custom pickers call `RT.setCustomColors`, save `rt.custom`, then
`setTheme('custom')` so everything is regenerated.

## Snapping

| Method | What it does |
|---|---|
| `snapPos(v, max, free)` | Rounds to the nearest grid line when snapping is on and `free` is false (Alt not held); steps back one line if that exceeds `max`; clamps to `[0, max]`. |
| `snapAngle(a, free)` | Rounds an angle to the rotation interval when rotation snap is on. |

Used by placing, moving, duplicating and path drawing (`snapPos`), and by handle
drags, Q/E and the inspector's rotation slider (`snapAngle`).

## Path drawing (Doppler Zone)

| Method | What it does |
|---|---|
| `drawDown(tool, gx, gy, e)` | Starts a draft. Line: `{ a, b }` from the (snapped) point. Circle: `{ c, r: 0 }`. Free: `{ pts }` (never snapped). Pen: adds an anchor to the current pen draft (creating it if needed); clicking within 9 px of the first anchor when there are at least three closes the path and finishes. `keep` remembers Shift. |
| `drawMove(gx, gy, e)` | Line: move the end. Circle: set the radius (snapped to the grid step when snapping). Free: append a point every 0.8 mm. Pen while dragging: set the new anchor's out handle to the drag and mirror it as the in handle (ignored under 1.5 mm, so a click makes a corner). |
| `drawUp()` | Line, circle, free: create the path if it is long enough (3 mm), simplifying freehand strokes first (0.6 mm tolerance). Pen: stop dragging, keep drafting. |
| `finishPen()` | Merges anchors closer than 1.5 mm (a double-click adds two), then creates the path if it has at least two anchors. |
| `createPath(d)` | `paths.fromDrawing(d)` → `objects.create('path', …)`, add, select, return to the Select tool unless Shift was held. |
| `cancelDraft()` | Drop the draft (tool change, Esc, right-click, workspace switch). |

## Saved page state

| Method | What it does |
|---|---|
| `snapshot()` | JSON `{ v: 2, ws, spaces: { tank, doppler: { tank, objects, visited } }, names, speed, gain, edges, waveSpeed, scopeSpan, scopeRange, scopeFixed, colors, view, running, grid }`. Objects are saved without `color` and `start`; path polylines and movers are not part of records. |
| `save()` | Writes the snapshot to `localStorage['rt.scene']` if it differs from `lastSaved`. Storage errors are ignored. |
| `readSaved()` | Parses `rt.scene`; accepts `v: 1` or `v: 2`. |
| `applySavedSettings(s)` | Validates and applies speed, gain, span, range, fixed value, edges, wave speed (through `RT.setWaveSpeed`, before the recorder and scope are created, so they get the right history length) and grid. |
| `restoreScene(s)` | Builds both workspaces (a `v: 1` save becomes the Ripple tank, with the Doppler Zone unvisited), rebuilding every record with `objects.restore` (skipping invalid ones), restores counters, enters the saved workspace, restores the edges menu and colours. Returns false if anything throws, so the caller loads the default. |

Other keys: `rt.theme` (theme id), `rt.custom` (custom colours) and
`rt.panels` (collapsed panels, scope height).

## Loop

| Method | What it does |
|---|---|
| `rebuild()` | Rasterises if `mediumDirty`; builds emitters if `elementsDirty`. |
| `advance(steps)` | `rebuild()`, then `steps` × (`paths.advanceAll`, `sim.step()`, `recorder.record()`). |
| `frame(now)` | Frame time `dt` (capped at 0.1 s); if running, `stepAcc += speed × dt / DT`, runs the whole steps (at most `MAX_STEPS_PER_FRAME`; surplus dropped so big tanks slow down rather than spiral) and refreshes the panel when a path is selected (live speed); else just rebuilds. Draws the visible views and the scope, updates the clock, saves about once a second. |

## Views and controls

| Method | What it does |
|---|---|
| `setView(v)` | Updates the buttons and which view containers are hidden, resizes. |
| `setTool(t)` | Cancels a draft if the tool changes, highlights the tool's buttons, sets the cursor, shows the tool's hint; the lens tool sets the material menu to Refractive. |
| `setRunning(r)` | Updates state and the Play button. |
| `resize()` | Resizes the 2D view, 3D view and scope. |
| `bindToolbar()` | Workspace switch, playback, views, speed (log mapping `0.01 × 100^(v/100)`), gain, edges, span, range, tools, wave speed (slider applies on `input`, number box on `change`), tank size and Fit, grid and snapping, zoom, wave colours, theme menu and custom pickers, presets. Blurs buttons after clicks so Space never presses them. |
| `bindPanels()` | Collapse buttons, the scope grip and the side panel grips; remembers state in `rt.panels` (`tools`, `inspector`, `scope` collapsed flags; `scopeH`; `toolsW`, `inspectorW`); defines `togglePanel(name)`. A side grip (`.side-grip[data-panel]`, a sibling between the panel and the stage) drags the panel's width, written as the CSS variable `--w` on the panel so the collapsed rule (30 px) still wins. Widths clamp to 170–440 px (tools) and 240–620 px (inspector), and to leave 360 px for the stage. Double-click removes `--w` (default width). Collapsing a panel hides its grip. |

## Pointer input (2D canvas): `bindCanvas()`

| Event | Behaviour |
|---|---|
| wheel | Zoom about the pointer (pinch arrives as ctrl+wheel, with a larger factor). |
| dblclick | Pen tool: finish the path. Select tool on empty water: fit the view. |
| pointerdown | Blurs any focused control. Middle: pan. Right: cancel a draft, else delete the object under the pointer. Then by tool: **draw tools** → `drawDown`; **delete** → delete the object under the pointer and start an erase drag; **box select** / **lasso** → start the shape; **object types** → create at the (snapped) point, select, keep the tool only with Shift, start moving it. **Select**, in priority order: a handle of the single selected object; a tank grip; an object (Shift toggles it in the selection; otherwise select it unless already selected, and start a group move led by it, remembering the grab offset); empty water (deselect unless Shift; pan if zoomed in). |
| pointermove | No drag: hover (Select and Delete tools), the pen's rubber band, the cursor. Pan; tank grip preview; erase (delete whatever is under the pointer); marquee corner; lasso point (every 3 px); draw (`drawMove`). Move: the lead object's pivot follows the pointer, snapped; every selected object moves by the same amount. Handle: `apply`, then snap the angle if it changed. Then `objectChanged` and `inspector.refresh()`. |
| pointerup / cancel | Finish the tank resize, pan, marquee, lasso or drawing; rebuild the panel after a move or handle drag. |

Helpers: `pointerGrid(e)`, `pick(gx, gy)` (topmost hit: receivers, then
sources, then paths, then obstacles, newest first; 7 px tolerance),
`pickHandle(e)` (nearest handle within 10 px), `pickTankGrip(e)`.

## Keys: `bindKeys()`

Ignored while an input, select or textarea has focus.

| Key | Action |
|---|---|
| Enter, Backspace/Delete (pen draft) | Finish the path; remove the last anchor (cancelling when none remain). |
| Space | Play / pause |
| Delete, Backspace | Delete the selection |
| Escape | Cancel a draft; otherwise Select tool and deselect |
| Ctrl/Cmd+D | Duplicate the selection |
| Q / E | Rotate each selected object by 5° (or the snap interval), wrapped to ±180°, snapped; not point sources and receivers |
| Tool letters | Looked up in `TOOL_KEYS[ws]` |
| 0, + / =, - | Fit, zoom in, zoom out |
| [ ] \ | Toggle the tools, Properties and waveform panels |
| 1 2 3 | 2D, 3D, split |

## Pitfalls

- Always call `objectChanged(o)` after editing a record, or the simulation
  will not see the change.
- `app.objects` is replaced (not mutated) by `removeMany` and `clearAll`;
  `setWorkspace` copies it back into `spaces` before switching.
- Settings that must survive a refresh need three places: `snapshot()`,
  `applySavedSettings()` (validated), and the control's initial value in
  `bindToolbar()`.
- New tool keys go into the right workspace's `TOOL_KEYS`; the same letter can
  mean different tools in the two workspaces. For a shared button whose key
  differs, give it `data-keys="tank|doppler"` instead of a key in its title.
- Never cache `K.DT` or `K.C_CELLS` across frames: `setWaveSpeed` changes them.
