# index.html

[← Overview](README.md)

## Purpose

The page shell. It holds the markup for every control, the two view canvases,
the waveform canvas and the panels, and loads the stylesheet and the scripts.
It contains no inline script: behaviour is attached by `js/ui/app.js` and
`js/ui/inspector.js`, which find elements by id.

## Structure

```
<header id="topbar">     brand · playback group · view switch · speed/gain/edges/preset
<main>
  <aside id="tools">     tools panel (left)
  <section id="stage">
    <div id="views">
      #view2d            canvas #c2d + zoom control
      #view3d            canvas #c3d + hint + no-WebGL message
    <div id="scopePanel">  grip · header (range, span) · canvas #scope
  <aside id="inspector">  #props and #objlist (right)
<script> × 11            in dependency order
```

## Element reference

Ids used by the scripts. "Bound in" names the method that attaches behaviour.

### Top bar

| Id / selector | Element | Bound in | Role |
|---|---|---|---|
| `#btnPlay` | button | `app.bindToolbar` | Play / pause; text switches between "❚❚ Pause" and "▶ Play" (`setRunning`). |
| `#btnStep` | button | `app.bindToolbar` | Pause and advance `STEP_BUTTON_STEPS` steps. |
| `#btnResetWaves` | button | `app.bindToolbar` | `resetWaves()`. |
| `#btnClear` | button | `app.bindToolbar` | `clearAll()`. |
| `#clock` | span | `app.frame` | Simulated time. |
| `#viewSeg button[data-view]` | buttons | `app.bindToolbar` | `data-view` = `2d`, `3d` or `split`. |
| `#speed`, `#speedLabel` | range 0–100, output | `app.bindToolbar` | Logarithmic speed slider and its readout. |
| `#gain` | range 0.3–10 | `app.bindToolbar` | Display gain. |
| `#edges` | select | `app.bindToolbar` | `absorb` / `reflect`. |
| `#preset` | select | `app.bindToolbar` | Filled from `RT.presets`; resets to the placeholder after loading. |

### Tools panel (`#tools`)

| Id / selector | Bound in | Role |
|---|---|---|
| `.collapse-btn` | `app.bindPanels` | Collapses the panel; `data-label` is used in its tooltip. |
| `.tool[data-tool]` | `app.bindToolbar` | One button per tool; `data-tool` is the object type, or `select`. |
| `#material` | read in `app.bindCanvas` | Material of new obstacles. |
| `#tankW`, `#tankH`, `#tankFit` | `app.bindToolbar` | Tank size and Fit to view. |
| `#gridStep`, `#gridOpacity`, `#gridOpacityNum`, `#snapMove`, `#snapRot`, `#rotStep` | `app.bindToolbar` | Grid and snapping. |
| `#theme` | `app.bindToolbar` | Filled from `RT.themes`. |
| `#peakColor`, `#flatColor`, `#troughColor`, `#colorReset` | `app.bindToolbar` | Wave colours. |
| `.hint` | none | Static help text. |

### Stage

| Id | Bound in | Role |
|---|---|---|
| `#c2d` | `RT.Render2D`, `app.bindCanvas` | 2D view canvas (all editing happens here). |
| `#zoomOut`, `#zoomIn`, `#zoomFit`, `#zoomLabel` | `app.bindToolbar` | 2D zoom control. |
| `#c3d` | `RT.Render3D` | 3D canvas (camera controls bound by the renderer itself). |
| `.no-gl-msg` | CSS | Shown when `#view3d` has class `no-gl`. |
| `#scopePanel .scope-grip` | `app.bindPanels` | Drag to resize the waveform panel. |
| `#vrange`, `#vfixed`, `#span` | `app.bindToolbar` | Waveform range mode, fixed value and time span. |
| `#scope` | `RT.Scope` | Waveform canvas. |

### Inspector (`#inspector`)

| Id | Filled by | Role |
|---|---|---|
| `#props` | `RT.Inspector.build` | The selected object's form. |
| `#objlist` | `RT.Inspector.buildList` | All objects. |

## Script order

The eleven `<script>` tags must stay in this order (see
[the overview](README.md#why-plain-scripts-and-the-load-order)):

```
js/core/constants.js  js/core/math.js  js/core/simulation.js  js/ui/themes.js
js/model/objects.js  js/render/render2d.js  js/render/render3d.js
js/render/scope.js  js/ui/presets.js  js/ui/inspector.js  js/ui/app.js
```

## Notes

- Button `title` attributes double as tooltips and list keyboard shortcuts;
  keep them in sync with `app.bindKeys`.
- New controls need: markup here, binding in `app.bindToolbar`, styling in
  `style.css` (check both themes), saving in `app.snapshot` /
  `applySavedSettings` if the value should survive a refresh, and the user
  manual.
