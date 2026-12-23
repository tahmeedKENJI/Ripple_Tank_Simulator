# index.html

[← Overview](README.md)

## Purpose

The page shell. It holds the markup for the menu bar's container, the
ribbon's controls, the tools panel, the view canvases, the waveform canvas,
the Properties panel and the dialogs, and loads the stylesheet and the
scripts. It contains no inline script: behaviour is attached by
`js/ui/app.js` (with `menus.js` and `icons.js`) and `js/ui/inspector.js`,
which find elements by id.

## Structure

```
<header id="menubar">    brand · <nav id="menus"> (filled by RT.MenuBar) · #wsBadge
<div id="ribbon">        .rgroup Playback · .rgroup Grid · .rgroup Simulation (icon controls)
<main>
  <aside id="tools">     tools panel (left): Edit tools; .ws-tools[data-ws=doppler] Paths;
                         Sources; Detectors (+ curve shape picker); Obstacles (material menu)
  <div class="side-grip" data-panel="tools">       drag to resize the tools panel
  <section id="stage">
    <div id="views">
      #view2d            canvas #c2d + zoom control + tool hint #drawHint
      #view3d            canvas #c3d + hint + no-WebGL message
      .view.extra × 0–2  extra viewports, appended by app.addViewport
    <div id="scopePanel">  grip · header (range, span) · canvas #scope
  <div class="side-grip" data-panel="inspector">   drag to resize the properties panel
  <aside id="inspector">  #props and #objlist (right)
#tip                     floating tooltip (RT.tips)
<dialog> × 4             shortcuts, save preset, confirm, colours
#presetFile              hidden file input (File > Load preset > From file…)
<script> × 16            in dependency order
```

## Element reference

Ids used by the scripts. "Bound in" names the method that attaches behaviour.

### Menu bar

| Id / selector | Bound in | Role |
|---|---|---|
| `#menus` | `RT.MenuBar` (from `app.menuDefinition()`) | The menu buttons; popups are appended to `body` while open. |
| `#wsBadge` | `app.enterWorkspace` | The current workspace's name. |

### Ribbon

Every control has a `data-tip` (its name, shown by `RT.tips` and copied to
`aria-label` by `app.bindRibbon`) and icons are `data-icon` placeholders
filled by `RT.icons.fill()`.

| Id / selector | Element | Bound in | Role |
|---|---|---|---|
| `#btnPlay` | button | `app.bindRibbon` | Play / pause; icon and tip swap in `setRunning`. |
| `#btnStep` | button | `app.bindRibbon` | Pause and advance `STEP_BUTTON_STEPS` steps. |
| `#btnResetWaves` | button | `app.bindRibbon` | `resetWaves()`. |
| `#btnClear` | button | `app.bindRibbon` | `clearAll()`. |
| `#clock` | span | `app.frame` | Simulated time. |
| `#gridShow` | toggle button | `app.bindRibbon` | Gridlines shown (`aria-pressed`). |
| `#gridOpacity` | range 0–100 | `app.bindRibbon` | Gridline opacity (%). |
| `#gridStep` | number | `app.bindRibbon` | Grid spacing (mm). |
| `#snapMove`, `#snapRot` | toggle buttons | `app.bindRibbon` | Snap to grid, snap rotation. |
| `#rotStep` | number | `app.bindRibbon` | Rotation snap interval (°); disabled while snap rotation is off. |
| `#waveField` | label | `app.showWaveSpeed` | Holds the wave speed controls; its `data-tip` is rewritten with what the speed allows. |
| `#waveSpeed`, `#waveSpeedNum` | range, number | `app.bindRibbon` | Wave speed (50–1000 mm/s). |
| `#speed`, `#speedLabel` | range 0–100, output | `app.bindRibbon` | Logarithmic playback speed slider and its readout. |
| `#gain` | range 0.3–10 | `app.bindRibbon` | Display gain. |
| `[data-edges]` | two buttons | `app.bindRibbon`, `app.showEdges` | `absorb` / `reflect`; the current one has class `on`. |
| `#tankW`, `#tankH` | numbers | `app.bindRibbon` | Tank size. |
| `#tankFit` | button | `app.bindRibbon` | `fitTank()`. |

### Tools panel (`#tools`)

| Id / selector | Bound in | Role |
|---|---|---|
| `.collapse-btn` | `app.bindPanels` | Collapses the panel; `data-label` is used in its tooltip. |
| `.tool[data-tool]` | `app.bindToolsPanel` | One button per tool; `data-tool` is `select`, `boxsel`, `lasso`, `delete`, a draw tool (`dline`, `dcircle`, `pen`, `free`, `curvesrc`, `curverx`, `freeform`) or an object type. |
| `.ws-tools[data-ws="doppler"]` | CSS | The Paths group, shown only in the Doppler workspace. |
| `.tool[data-keys]` | `app.enterWorkspace` | Buttons whose shortcut differs per workspace: `data-keys="L|Shift+L|L"` (Stationary, Doppler, Far field). The title gets the right key appended on every workspace switch. |
| `.curve-shape[data-for] [data-curve]` | `app.bindToolsPanel` | Two rows, one under Sources (`data-for="curvesrc"`) and one under Detectors (`data-for="curverx"`): `line`, `circle`, `pen`, `free`. A click sets the shared shape (`setCurveShape`) and picks the row's tool. |
| `#material` | read in `app.bindCanvas` / `createDrawn`; set by the Create menu | Material of new obstacles. |

### Stage

| Id | Bound in | Role |
|---|---|---|
| `#c2d` | `RT.Render2D`, `app.bindCanvas` | Main 2D view canvas. |
| `#zoomOut`, `#zoomIn`, `#zoomFit`, `#zoomLabel` | `app.bindRibbon` | Main 2D view zoom control. |
| `#drawHint` | `app.setTool` | Hint for the active selection or drawing tool; hidden for other tools. |
| `#c3d` | `RT.Render3D` | 3D canvas (camera controls bound by the renderer itself). |
| `.no-gl-msg` | CSS | Shown when `#view3d` has class `no-gl`. |
| `.view.extra` | `app.addViewport` | Extra viewport: `.vp-head` (title, controls, close) and `.vp-body canvas`. |
| `#scopePanel .scope-grip` | `app.bindPanels` | Drag to resize the waveform panel. |
| `.side-grip[data-panel]` | `app.bindPanels` | Between `main`'s children: drag to resize the tools or properties panel; double-click resets. |
| `#vrange`, `#vfixed`, `#span` | `app.bindRibbon` | Waveform range mode, fixed value and time span. |
| `#scope` | `RT.Scope` | Waveform canvas. |

### Inspector (`#inspector`)

| Id | Filled by | Role |
|---|---|---|
| `#props` | `RT.Inspector.build` | The selected object's form. |
| `#objlist` | `RT.Inspector.buildList` | All objects. |

### Dialogs and overlays

| Id | Opened by | Role |
|---|---|---|
| `#tip` | `RT.tips` | The floating tooltip. |
| `#dlgShortcuts`, `#shortcutsBody` | Help menu, <kbd>?</kbd> | Keyboard and mouse tables (`app.shortcutsHtml()`). |
| `#dlgSavePreset`, `#presetName`, `#presetSave`, `#presetDownload` | `app.openSavePreset` (File menu, Ctrl+S) | Save this workspace as a preset in the browser or as a file. |
| `#dlgConfirm`, `#dlgConfirmTitle`, `#dlgConfirmText`, `#dlgConfirmOk` | `RT.dialogs.confirm` | Yes / no question (Restore defaults, errors). |
| `#dlgColors` with `#peakColor`, `#flatColor`, `#troughColor`, `#colorReset`, `#customTheme`, `#cBg`, `#cPanel`, `#cText`, `#cAccent`, `#cReset`, `#cContrast` | `app.openColors` (Preferences menu) | Wave colours, and the custom theme colours with their contrast readout (Custom theme only). |
| `#presetFile` | `app.loadPresetFile` | Hidden file input. |

Buttons marked `data-close` close their dialog (`RT.dialogs.init`).

## Script order

The sixteen `<script>` tags must stay in this order (see
[the overview](README.md#why-plain-scripts-and-the-load-order)):

```
js/core/constants.js  js/core/math.js  js/core/simulation.js  js/core/farfield.js
js/ui/themes.js  js/model/objects.js  js/model/paths.js  js/render/render2d.js
js/render/render3d.js  js/render/scope.js  js/render/beam.js  js/ui/presets.js
js/ui/icons.js  js/ui/menus.js  js/ui/inspector.js  js/ui/app.js
```

## Notes

- Ribbon controls have no visible text: give every one a `data-tip`, and an
  icon from `icons.js`. Tool buttons in the tools panel keep `title`
  tooltips with their keyboard shortcut; keep them in sync with
  `TOOL_KEYS` and the shortcuts dialog.
- New controls need: markup here, binding in `app.bindRibbon` (or a menu
  item in `app.menuDefinition`), styling in `style.css` (check every theme),
  saving in `app.snapshot` / `applySavedSettings` if the value should survive
  a refresh, and the user manual.
