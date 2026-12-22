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
| `index.html` | [index.html.md](index.html.md) | Page shell: every control's markup, and the script load order. |
| `css/style.css` | [css/style.css.md](css/style.css.md) | Layout and both themes (Midnight and White & Red). |
| `js/core/constants.js` | [js/core/constants.js.md](js/core/constants.js.md) | The `RT` namespace, grid and physical constants, small helpers. |
| `js/core/math.js` | [js/core/math.js.md](js/core/math.js.md) | 4×4 matrix helpers for the 3D camera. |
| `js/core/simulation.js` | [js/core/simulation.js.md](js/core/simulation.js.md) | The wave solver: fields, media, PML, source injection. |
| `js/ui/themes.js` | [js/ui/themes.js.md](js/ui/themes.js.md) | The five themes' canvas colours, and the Custom theme generator. |
| `js/model/objects.js` | [js/model/objects.js.md](js/model/objects.js.md) | Object types: geometry, signals, rasterising, emitters, handles, hit tests, inspector schema. |
| `js/model/paths.js` | [js/model/paths.js.md](js/model/paths.js.md) | Doppler Zone paths: shapes, arc-length polylines, drawing → records, movers. |
| `js/render/render2d.js` | [js/render/render2d.js.md](js/render/render2d.js.md) | The 2D top view: field image, grid, objects, handles, zoom and pan. |
| `js/render/render3d.js` | [js/render/render3d.js.md](js/render/render3d.js.md) | The WebGL2 height-field view and its camera. |
| `js/render/scope.js` | [js/render/scope.js.md](js/render/scope.js.md) | Waveform recording and the waveform panel. |
| `js/ui/presets.js` | [js/ui/presets.js.md](js/ui/presets.js.md) | Ready-made tank layouts. |
| `js/ui/inspector.js` | [js/ui/inspector.js.md](js/ui/inspector.js.md) | The Properties panel and the object list. |
| `js/ui/app.js` | [js/ui/app.js.md](js/ui/app.js.md) | The controller: workspaces, selection, tools and drawing, the frame loop, saved state. |

`fonts/` holds the Schibsted Grotesk font (latin subset, WOFF2) used by the
White & Red theme, and its licence (`OFL.txt`, SIL Open Font License). It is
loaded by an `@font-face` rule in `css/style.css`.

## Architecture at a glance

```
┌──────────────────────────── index.html ────────────────────────────┐
│ top bar · tools panel · 2D/3D canvases · waveform panel · inspector │
└────────────────────────────────┬───────────────────────────────────┘
                                 │ DOM events
                        ┌────────▼────────┐
                        │   ui/app.js     │ controller (RT.app)
                        │ state, input,   │
                        │ loop, saving    │
                        └─┬──────┬──────┬─┘
        edits records     │      │      │ draws each frame
   ┌──────────────────────▼┐  ┌──▼──────────────┐  ┌────────────────────┐
   │ model/objects.js      │  │ core/simulation │  │ render2d / render3d│
   │ types, geometry,      ├─►│ fields + media  ├─►│ scope (recorder)   │
   │ emitters, schema      │  │ step()          │  │                    │
   └───────────▲───────────┘  └─────────────────┘  └────────────────────┘
               │ schema                      themes.js colours everything
        ┌──────┴────────┐
        │ inspector.js  │ Properties panel and object list
        └───────────────┘
```

| Layer | Files | Responsibility |
|---|---|---|
| Core | `constants.js`, `math.js`, `simulation.js` | Numbers and physics. No DOM, no objects. |
| Model | `objects.js`, `paths.js` | What objects are, how each one becomes media (obstacles) or emitters (sources), and how paths move their carriers. |
| Rendering | `render2d.js`, `render3d.js`, `scope.js` | Read the simulation and the objects; draw. They never change physics. |
| Interface | `themes.js`, `presets.js`, `inspector.js`, `app.js`, `index.html`, `style.css` | Controls, input, layout, persistence. |

## Why plain scripts, and the load order

Every JavaScript file is a plain script wrapped in an IIFE that adds to one
global namespace, `window.RT`. ES modules would not load from `file://` in
most browsers, and the page must work when opened straight from disk. The
price is that load order matters. `index.html` loads:

```
constants → math → simulation → themes → objects → paths → render2d → render3d → scope → presets → inspector → app
```

A file may use, at load time, only what earlier files defined. Functions may
refer to later definitions, because they run after everything has loaded.
`app.js` creates the single instance `RT.app` on `DOMContentLoaded`.

## The RT namespace

| Name | Defined in | What it is |
|---|---|---|
| `RT.const` | constants.js | Constants (grid, physics, limits) |
| `RT.clamp`, `RT.deg`, `RT.rad` | constants.js | Helpers |
| `RT.m4` | math.js | Matrix helpers |
| `RT.Simulation` | simulation.js | Solver class |
| `RT.themes`, `RT.theme`, `RT.themeName`, `RT.applyTheme` | themes.js | Themes |
| `RT.customColors`, `RT.customDefaults`, `RT.setCustomColors`, `RT.colorMath` | themes.js | Custom theme colours; colour mixing and contrast helpers |
| `RT.objects`, `RT.TYPES`, `RT.MATERIALS`, `RT.signal`, `RT.tonesOf`, `RT.MAX_TONES` | objects.js | Object model |
| `RT.paths` | paths.js | Doppler Zone paths and movers |
| `RT.hexToRgb`, `RT.Render2D` | render2d.js | 2D view |
| `RT.Render3D` | render3d.js | 3D view |
| `RT.Recorder`, `RT.Scope` | scope.js | Waveforms |
| `RT.presets` | presets.js | Presets |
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

The app has two workspaces, **Ripple tank** (`'tank'`) and **Doppler Zone**
(`'doppler'`). Each keeps its own object list and tank size in
`app.spaces[ws]`; `app.objects` is always the active workspace's list. One
simulation, one recorder and one set of renderers serve whichever is active.
`body[data-ws]` tells the CSS which workspace's tools to show (elements marked
`data-ws="tank"` or `data-ws="doppler"`). Presets carry a `ws` field to appear
in the right menu. See [app.js](js/ui/app.js.md#workspaces).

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
   advance(n): × n: paths.advanceAll() (move carriers), sim.step(), recorder.record()
   draw:       render2d / render3d read sim.p; scope reads the recorder
                  │
   every ~1 s: app.save() → localStorage
```

The object records are the single source of truth. The simulation's media and
emitters are derived from them, and rebuilt only when flagged dirty: obstacles
and headlights dirty the medium; sources dirty the emitters.

## One frame

1. `requestAnimationFrame` calls `app.frame(now)`.
2. If running, the speed accumulator decides how many solver steps are due
   (`speed × frame time / DT`, capped at 20).
3. `advance(n)` rebuilds dirty media or emitters, then n times: moves every
   path carrier (`paths.advanceAll`), runs `sim.step()`, and records
   (`recorder.record()`).
4. The visible views draw: `render2d.draw()` and/or `render3d.draw()`, then
   `scope.draw()`.
5. The clock updates; about once a second the state is saved.

## Where to look for…

| Task | Files |
|---|---|
| Change the physics or the boundary | `simulation.js`, `constants.js` |
| Add an object type | see the checklist below |
| Change how something looks | `render2d.js`, `render3d.js`, `themes.js`, `style.css` |
| Add a control | `index.html`, `app.js` (`bindToolbar`), `style.css`, saved state in `app.js` |
| Add an object setting | `objects.js` (`defaults`, `schema`), and whatever uses it |
| Add a preset | `presets.js` (with `ws: 'doppler'` for the Doppler Zone) |
| Change path drawing or motion | `paths.js`, `app.js` (draw tools), `render2d.js` (`drawPath`, `drawDraft`) |
| Change a theme or add one | `themes.js`, `style.css` |

## Adding a new object type: checklist

1. `objects.js`: an entry in `TYPES` with defaults; geometry (`insideLocal`,
   `boundRadius`) for obstacles; emitters in `buildElements` for sources;
   entries in `handles`, `hit` and `schema`.
2. `render2d.js`: drawing in `drawObject`.
3. `render3d.js`: posts, if it is a source or receiver spanning more than one
   point.
4. `scope.js`: its kind label.
5. `index.html` and `app.js`: a tool button (inside the right workspace's
   `ws-tools` group) and a free key in that workspace's `TOOL_KEYS` map.
6. `app.js` `objectChanged`: whether it dirties the medium.
7. `presets.js`: a preset, if it deserves one.
8. Docs: the user manual, the matching documents here, the design process and
   the update notes.
