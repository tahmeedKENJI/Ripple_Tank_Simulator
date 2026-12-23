# Code explanations: overview

This folder explains the simulator's code. This page is the overview: how the
pieces fit together. Each source file then has its own detailed document, in
a folder tree that mirrors the source tree.

Keep these documents in step with the code. When a change alters something
described here, update the matching file document (and this overview, if the
architecture changed) in the same commit.

## Per-file documents

| Source file | Document | In one line |
|---|---|---|
| `index.html` | [index.html.md](index.html.md) | Page shell: menu bar, ribbon, panels, dialogs, and the script load order. |
| `css/style.css` | [css/style.css.md](css/style.css.md) | Layout, menus, ribbon, dialogs, viewports, and the five themes' variables. |
| `js/core/constants.js` | [js/core/constants.js.md](js/core/constants.js.md) | The `RT` namespace, grid and physical constants, small helpers. |
| `js/core/math.js` | [js/core/math.js.md](js/core/math.js.md) | 4×4 matrix helpers for the 3D camera. |
| `js/core/simulation.js` | [js/core/simulation.js.md](js/core/simulation.js.md) | The wave solver: fields, media (including partly reflective layers and moving obstacles), PML, source injection. |
| `js/core/farfield.js` | [js/core/farfield.js.md](js/core/farfield.js.md) | Far-field beam pattern by a near-to-far-field transform of the running phasor on a contour. |
| `js/ui/themes.js` | [js/ui/themes.js.md](js/ui/themes.js.md) | The five themes' canvas colours, and the Custom theme generator. |
| `js/model/objects.js` | [js/model/objects.js.md](js/model/objects.js.md) | Object types: geometry, signals (including chirps), rasterising, emitters, handles, hit tests, inspector schema. |
| `js/model/paths.js` | [js/model/paths.js.md](js/model/paths.js.md) | Drawn curves (Doppler paths and curve arrays): shapes, arc-length polylines, drawing → records, movers, carried obstacles. |
| `js/render/render2d.js` | [js/render/render2d.js.md](js/render/render2d.js.md) | The 2D top view: field image, grid, objects, handles, zoom and pan. |
| `js/render/render3d.js` | [js/render/render3d.js.md](js/render/render3d.js.md) | The WebGL2 height-field view and its camera. |
| `js/render/scope.js` | [js/render/scope.js.md](js/render/scope.js.md) | Waveform recording and the waveform panel. |
| `js/render/beam.js` | [js/render/beam.js.md](js/render/beam.js.md) | The beam pattern viewport (polar plot). |
| `js/ui/presets.js` | [js/ui/presets.js.md](js/ui/presets.js.md) | Ready-made tank layouts for the three workspaces. |
| `js/ui/icons.js` | [js/ui/icons.js.md](js/ui/icons.js.md) | The ribbon's SVG line icons. |
| `js/ui/menus.js` | [js/ui/menus.js.md](js/ui/menus.js.md) | Menu bar component, floating tooltips, dialogs. |
| `js/ui/inspector.js` | [js/ui/inspector.js.md](js/ui/inspector.js.md) | The Properties panel and the object list. |
| `js/ui/app.js` | [js/ui/app.js.md](js/ui/app.js.md) | The controller: workspaces, menus and ribbon, selection, tools and drawing, viewports, presets, the frame loop, saved state. |

`fonts/` holds the Schibsted Grotesk font (latin subset, WOFF2) used by the
White & Red theme, and its licence (`OFL.txt`, SIL Open Font License). It is
loaded by an `@font-face` rule in `css/style.css`.

## Architecture at a glance

```
┌──────────────────────────────── index.html ────────────────────────────────┐
│ menu bar · ribbon · tools panel · 2D/3D/extra viewports · waveforms · inspector │
└────────────────────────────────┬───────────────────────────────────────────┘
                                 │ DOM events
                        ┌────────▼────────┐
                        │   ui/app.js     │ controller (RT.app)
                        │ state, input,   │
                        │ loop, saving    │
                        └─┬──────┬──────┬─┘
        edits records     │      │      │ draws each frame
   ┌──────────────────────▼┐  ┌──▼──────────────┐  ┌────────────────────┐
   │ model/objects.js      │  │ core/simulation │  │ render2d / render3d│
   │ model/paths.js        ├─►│ fields + media  ├─►│ scope (recorder)   │
   │ types, geometry,      │  │ step()          │  │ beam (polar plot)  │
   │ emitters, schema      │  │ core/farfield   │  │                    │
   └───────────▲───────────┘  └─────────────────┘  └────────────────────┘
               │ schema                      themes.js colours everything
        ┌──────┴────────┐
        │ inspector.js  │ Properties panel and object list
        └───────────────┘
```

| Layer | Files | Responsibility |
|---|---|---|
| Core | `constants.js`, `math.js`, `simulation.js`, `farfield.js` | Numbers and physics. No DOM, no objects. |
| Model | `objects.js`, `paths.js` | What objects are, how each one becomes media (obstacles) or emitters (sources), and how paths move their carriers. |
| Rendering | `render2d.js`, `render3d.js`, `scope.js`, `beam.js` | Read the simulation and the objects; draw. They never change physics. |
| Interface | `themes.js`, `presets.js`, `icons.js`, `menus.js`, `inspector.js`, `app.js`, `index.html`, `style.css` | Controls, input, layout, persistence. |

## Why plain scripts, and the load order

Every JavaScript file is a plain script wrapped in an IIFE that adds to one
global namespace, `window.RT`. ES modules would not load from `file://` in
most browsers, and the page must work when opened straight from disk. The
price is that load order matters. `index.html` loads:

```
constants → math → simulation → farfield → themes → objects → paths → render2d → render3d → scope → beam → presets → icons → menus → inspector → app
```

A file may use, at load time, only what earlier files defined. Functions may
refer to later definitions, because they run after everything has loaded.
`app.js` creates the single instance `RT.app` on `DOMContentLoaded`.

## The RT namespace

| Name | Defined in | What it is |
|---|---|---|
| `RT.const` | constants.js | Constants (grid, physics, limits) |
| `RT.clamp`, `RT.deg`, `RT.rad`, `RT.setWaveSpeed` | constants.js | Helpers |
| `RT.m4` | math.js | Matrix helpers |
| `RT.Simulation` | simulation.js | Solver class |
| `RT.FarField`, `RT.farfieldLobe` | farfield.js | Far-field pattern and its main-lobe summary |
| `RT.themes`, `RT.theme`, `RT.themeName`, `RT.applyTheme` | themes.js | Themes |
| `RT.customColors`, `RT.customDefaults`, `RT.setCustomColors`, `RT.colorMath` | themes.js | Custom theme colours; colour mixing and contrast helpers |
| `RT.objects`, `RT.TYPES`, `RT.MATERIALS`, `RT.signal`, `RT.chirp`, `RT.tonesOf`, `RT.MAX_TONES` | objects.js | Object model |
| `RT.paths` | paths.js | Drawn curves, movers, carried obstacles, curve-array elements |
| `RT.hexToRgb`, `RT.Render2D` | render2d.js | 2D view |
| `RT.Render3D` | render3d.js | 3D view |
| `RT.Recorder`, `RT.Scope` | scope.js | Waveforms |
| `RT.BeamView` | beam.js | Beam pattern viewport |
| `RT.presets` | presets.js | Presets |
| `RT.icons` | icons.js | Ribbon icons |
| `RT.MenuBar`, `RT.tips`, `RT.dialogs` | menus.js | Menu bar, tooltips, dialogs |
| `RT.Inspector` | inspector.js | Properties panel |
| `RT.app` | app.js | The running application |

## Units and coordinates

- One cell is 1 mm. Positions are in cells (fractional allowed), x to the
  right and **y pointing down**, origin at the tank's top-left corner.
- Angles are stored in radians (`o.angle`) and shown in degrees. Because y
  points down, positive angles turn clockwise on screen.
- Each object has a local frame: origin at its pivot (`o.x`, `o.y`), rotated by
  `o.angle`. Shapes and handles are defined in local coordinates; sources emit
  towards local +x.
- Time: one solver step is `DT = 0.5 / C_CELLS` seconds (1/600 s at the
  default speed); simulated time is `steps × DT`.
- Wave speed: `C_CELLS` cells per second, 300 (0.3 m/s) by default and set by
  the user through `RT.setWaveSpeed` (50–1000). Wavelength in mm is
  `C_CELLS / f`. Read `RT.const.C_CELLS` and `RT.const.DT` at the moment you
  need them; never copy them into a module-level variable, because they change
  at run time.

## Workspaces

The app has three workspaces: **Stationary** (key `'tank'`, kept from when it
was called the Ripple tank, so saves stay compatible), **Doppler**
(`'doppler'`) and **Far field** (`'farfield'`). Each keeps its own object list
and tank size in `app.spaces[ws]`; `app.objects` is always the active
workspace's list. One simulation, one recorder, one far-field engine and one
set of renderers serve whichever is active. `body[data-ws]` tells the CSS
which workspace-only elements to show (the Paths group is marked
`data-ws="doppler"`). Presets carry a `ws` field to appear in the right menu.
See [app.js](js/ui/app.js.md#workspaces).

## The interface shell

The page is a menu bar, a ribbon, then the main row (tools panel, stage,
Properties panel). The menus are built by `RT.MenuBar` (menus.js) from a
definition returned by `app.menuDefinition()`; items are functions of the app's
state, read each time a menu opens. The ribbon's controls are icons
(`data-icon`, filled by icons.js) named by a floating tooltip (`data-tip`,
shown by `RT.tips`). Dialogs are native `<dialog>` elements opened through
`RT.dialogs`.

## Data flow

```
            user input (app.js, inspector.js)
                  │ edits plain object records
                  ▼
   app.objects ── objectChanged(o) ──► mediumDirty / elementsDirty
                  │
   each frame:    ▼
   rebuild():  objects.rasterize()      → sim media (walls, wave speed, damping)
               objects.buildElements()  → sim.elements (driven cells, delays, gains)
               paths.stampObstacles()   → moving obstacles on top of the media
   advance(n): × n: paths.advanceAll() (move carriers, re-stamp moving obstacles),
                    sim.step(), recorder.record(), farfield.accumulate()
   draw:       render2d views / render3d read sim.p; scope reads the recorder;
               ~3× a second farfield.pattern() → app.beamPattern → beam view, overlay
                  │
   every ~1 s: app.save() → localStorage
```

The object records are the single source of truth. The simulation's media and
emitters are derived from them, and rebuilt only when flagged dirty: obstacles
and headlights dirty the medium; sources dirty the emitters. Either also
restarts the far-field average.

## One frame

1. `requestAnimationFrame` calls `app.frame(now)`, which asks for the next
   frame straight away and runs the rest inside `try`/`catch`, so an error
   is logged (and kept in `app.lastError`) without stopping the animation.
2. If running, the speed accumulator decides how many solver steps are due
   (`speed × frame time / DT`, capped at 20).
3. `advance(n)` rebuilds dirty media or emitters, then n times: moves every
   path carrier and re-stamps moving obstacles (`paths.advanceAll`), runs
   `sim.step()`, records (`recorder.record()`) and, if a beam pattern is
   shown, accumulates the far-field phasors.
4. About three times a second, if a beam pattern is shown, the pattern is
   recomputed.
5. The visible views draw: the main `render2d.draw()` and/or
   `render3d.draw()`, every extra viewport, then `scope.draw()`.
6. The clock updates; about once a second the state is saved.

## Tests

The repository's `tests/` folder holds the automated checks (unit, physics,
regression, browser and stress suites; `node tests/run.js`). See
[tests/README.md](../../../tests/README.md). Node tests load the non-DOM
scripts in page order (`tests/lib/load.js`); browser tests drive the page
from `file://` through `RT.app` and real mouse and keyboard events.

## Where to look for…

| Task | Files |
|---|---|
| Change the physics or the boundary | `simulation.js`, `constants.js` |
| Add an object type | see the checklist below |
| Change how something looks | `render2d.js`, `render3d.js`, `themes.js`, `style.css` |
| Add a ribbon control | `index.html` (with `data-icon` and `data-tip`), `icons.js` (a new icon), `app.js` (`bindRibbon`), `style.css`, saved state in `app.js` |
| Add a menu item | `app.js` (`menuDefinition`) |
| Add an object setting | `objects.js` (`defaults`, `schema`), and whatever uses it |
| Add a preset | `presets.js` (with `ws: 'doppler'` or `ws: 'farfield'`) |
| Change curve drawing or motion | `paths.js`, `app.js` (`DRAW_TOOLS`, `drawDown`/`drawMove`/`drawUp`, `createDrawn`), `render2d.js` (`drawPath`, `drawCurveArray`, `drawDraft`) |
| Change the beam pattern | `farfield.js`, `beam.js`, `render2d.js` (`drawBeamOverlay`) |
| Change a theme or add one | `themes.js`, `style.css` |

## Adding a new object type: checklist

1. `objects.js`: an entry in `TYPES` with defaults; geometry (`insideLocal`,
   `boundRadius`) for obstacles; emitters in `buildElements` for sources;
   entries in `handles`, `hit` and `schema`.
2. `render2d.js`: drawing in `drawObject`.
3. `render3d.js`: posts, if it is a source or receiver spanning more than one
   point.
4. `scope.js`: its kind label.
5. `index.html` and `app.js`: a tool button in the tools panel, a free key in
   `COMMON_KEYS` (or one workspace's `TOOL_KEYS`), an item in the Create menu
   (`menuDefinition`), and the shortcuts dialog (`shortcutsHtml`). Drawn
   objects also need an entry in `DRAW_TOOLS` and a branch in `createDrawn`.
6. `app.js` `objectChanged`: whether it dirties the medium.
7. `presets.js`: a preset, if it deserves one.
8. Docs: the user manual, the matching documents here, the design process and
   the update notes.
