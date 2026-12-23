# Update notes

One entry per stable pushed commit, newest first. Each entry gives the date,
branch, commit (title, plus hash where known), what changed for users, and how
it was verified. See [../dev_docs.md](../dev_docs.md) for what counts as stable.

An entry is written in the same commit it describes, so its hash is filled in
by a later update.

## This repository (`tahmeedKENJI/Ripple_Tank_Simulator`)

### 2026-12-23: Manual chirps (`development_claude`)

Commit "Manual triggering for chirps".

- Chirp sources have the same Automatic / Manual setting as pulses
  (labelled *Sweeps*), with a **Send chirp** button that plays one sweep per
  click.
- Docs: user manual, `objects.js` explanation, design process.
- Verified: the whole suite, 139 tests, passes. New tests: a manual chirp is
  silent until triggered, matches the automatic sweep sample for sample and
  does not repeat; the settings are labelled Sweeps and Send chirp; in the
  page, each click sends one sweep and nothing more.

### 2026-12-23: Workspace features stay in their workspace (`development_claude`)

Commit `a9e436f` "Keep each workspace's features in it; per-workspace viewports".

- Far-field features (beam pattern viewport, beam pattern on the tank,
  measurement line, far-field circle, the Far-field label setting) work
  only in the Far-field workspace; their menu items are greyed out
  elsewhere. Paths stay Doppler only.
- Each workspace has its own extra viewports, restored when you come back
  and after a reload. Older saves are converted.
- Manual: a fuller explanation of how the beam pattern is calculated (a
  near-to-far-field transform from the dotted line, not a measurement at the
  far-field distance). Code explanations for `app.js`, `render2d.js` and
  `objects.js`; design process.
- Verified: new regression tests (menu items disabled per workspace, no
  far-field drawing or averaging outside Far field, per-workspace viewports
  across switches and a reload, conversion of an older save), each failing
  on the previous code; the three tests that used far-field features in
  other workspaces were updated. Unit, regression, browser and stress suites
  pass (117 tests); physics unchanged (no solver change).

### 2026-12-23: Manual pulses (`development_claude`)

Commit `29d755b` "Manual pulses: a Pulses setting and a Send pulse button".

- Pulse sources have a **Pulses** setting: Automatic (repeat) or Manual
  (trigger). In manual mode a **Send pulse** button in the Properties panel
  sends one pulse per click; nothing is sent otherwise. Works for every
  source type, including arrays, curve arrays and sources on Doppler paths.
- The waveform "Repeating pulse" is now called "Pulse".
- The Properties panel supports action buttons.
- Docs: user manual, `objects.js`, `inspector.js` and `app.js`
  explanations, design process.
- Verified: the whole suite, 133 tests, passes. New tests: the manual drive
  is exactly 0 until a trigger, matches the automatic burst sample for
  sample and does not repeat; in the solver the water stays still until the
  trigger and the pulse arrives on time (front 1.208 s for a trigger at
  0.5 s and 200 mm); in the page, Pulses › Manual hides Repeat and shows
  Send pulse, each click sends one pulse, arrays and curve arrays fire,
  a pulse sent while paused waits for Play, and the setting survives a
  reload while pending pulses do not.

### 2026-12-23: Far-field label checkbox on sources (`development_claude`)

Commit `f98f473` "Far-field label checkbox in source properties".

- Every source has a **Far-field label** checkbox (shown in the Far-field
  workspace or while a beam pattern is shown) that hides the writing on its
  far-field circle. It is saved with the scene and in presets.
- The Properties panel supports checkbox settings.
- Docs: user manual, `inspector.js`, `objects.js`, `render2d.js` and
  `app.js` explanations, design process.
- Verified: new regression tests (on/off, selected and not, saved across a
  reload, the beam average not restarted, the row shown only with the
  far-field marks) and a unit test for checkbox fields; unit, regression and
  browser suites (96 tests) and the Properties and fuzzing stress tests pass;
  the contrast audit covers the new row in every theme.

### 2026-12-23: Beam-pattern contour follows tank resizing (`development_claude`)

Commit `7ff0959` "Beam-pattern contour follows the tank while it is resized; its label
only in the Far-field workspace".

- The dotted "beam pattern measured on this line" rectangle now follows the
  tank live while a tank edge is dragged (before, it waited for the release
  and was clipped to the old rim).
- Its writing (and the "needs absorbing edges" note) appears only in the
  Far-field workspace; elsewhere a beam pattern view shows the bare line.
- Docs: user manual, `render2d.js` explanation, design process.
- Verified: two new regression tests (the label one fails on the previous
  code; the drag one needs the new contour helper, and a spy on the old code
  showed the contour 321 px wide while the preview was 529 px); regression
  and browser suites pass (46 tests).

### 2026-12-23: Bug fixes, far-field markings, pen for sources, test suite (`development_claude`)

Commit `d7297d2` "Fix the reflectivity-0 freeze and the Paths menu; far-field markings;
pen row for sources; automated test suite".

- **Fixed**: setting a partly reflective obstacle's reflectivity to 0 % froze
  the view until a reload. The animation loop now also survives any error
  instead of stopping.
- **Fixed**: Create › Paths stayed disabled in the Doppler workspace.
- **Far field**: the 2D view shows the dotted line the beam pattern is
  measured on, and the far-field circle for every source type (2 *D*² / λ,
  or 2 λ for point-like sources), for the selected source or, with nothing
  selected, for the whole scene including obstacles. The beam viewport says
  where its numbers come from. Labels are no longer cut off at the tank's
  rim.
- **Pen for sources**: a Curve row under Sources › On a curve (as under
  Detectors); clicking a shape also picks the tool.
- **Tests**: a new `tests/` folder with unit, physics, regression, browser
  and stress suites and a runner (`node tests/run.js`); see
  [tests/README.md](../../tests/README.md). The development docs,
  CLAUDE.md and the contributor instructions now require the suite to pass
  and a regression test for every bug fix.
- Docs: user manual (curve rows, far-field markings, "Where the far field
  starts", 0 % reflectivity); code explanations for `farfield.js`,
  `render2d.js`, `beam.js`, `objects.js`, `app.js`, `index.html` and the
  overview; design process.
- Verified: the whole suite, 123 tests, passes (about 13 minutes here). The
  six regression tests for this round's reports were run against the
  previous code and all failed there. Measured: partly reflective wall at
  0/25/50/90 % reflects 0.0/25.2/50.2/90.1 % and passes the rest; solid at
  0 % reflects 1.8 % and passes nothing; moving source 33.28/14.27 Hz
  (theory 33.33/14.29); moving mirror 22.56 Hz (22.50); arrays steered
  0/30/−45° within 1° and their widths within 0.4°; f × λ within 0.4% at
  150, 300 and 1000 mm/s; lowest text contrast 4.54:1 (Custom) to 10.27:1
  (High contrast).

### 2026-12-23: Menus, ribbon, Far-field workspace, curve arrays, new obstacles (`development_claude`)

Commit `cf5e066` "Menu bar and ribbon, Far-field workspace with beam patterns, curve
arrays, chirps, partly reflective, freehand and moving obstacles".

- **Interface**: a menu bar (File, Edit, View, Create, Workspace,
  Preferences, Help) and an icon ribbon (playback, grid and snapping, wave
  speed, playback speed, gain, edges, tank size) with floating labels; the
  tools panel keeps only editing and creation tools; dialogs for keyboard
  shortcuts, saving presets, colours and confirmations.
- **File menu**: Restore defaults; Save preset (in the browser or as a file);
  Load preset (built-in, saved, from file); Delete saved preset.
- **View menu**: up to two extra viewports (2D view or beam pattern), the
  beam pattern on the tank, a gridlines toggle.
- **Far-field workspace**: a 900 × 700 mm tank, eight presets with 12 mm
  waves, a live far-field beam pattern computed from the simulation, and the
  Fraunhofer distance around the selected source.
- **New objects**: sources and receivers on a curve (line, circle, pen or
  freehand; steerable sources), freehand obstacles, the partly reflective
  material, and paths that carry an obstacle (moving mirrors). New Doppler
  preset: *Moving mirror*.
- **Chirp** waveform for every source.
- **Drawing** snaps while you draw (with a cursor marker), including the
  start and end of freehand strokes. Fixed: closed freehand strokes were
  thrown away by the simplifier.
- Every source, detector and obstacle is now available in every workspace;
  the Ripple tank workspace is now called Stationary.
- Docs: user manual rewritten for the new interface and features; code
  explanations updated, with new documents for `farfield.js`, `beam.js`,
  `icons.js` and `menus.js`; design process; brainstorming updated (chirp,
  partly reflective walls and moving obstacles removed; focusing and
  tapering of curve arrays, and pen-drawn obstacles, kept as the parts not
  yet built).
- Verified: partly reflective walls and solids within 1% straight on and 4%
  tilted, at 15 and 30 Hz; moving mirror 22.56 Hz against 22.50; far-field
  transform against a point source and steered arrays (within 0.7 dB and
  0.4°); chirp frequency within 0.05 Hz; the earlier Doppler, kinematics and
  wave-speed checks unchanged after the solver changes. Browser tests of every
  menu, the ribbon and tooltips, presets in the browser, as files and from
  files, restore defaults, viewports (including editing in an extra 2D view),
  the far-field workspace, curve tools with snapping, freehand and moving
  obstacles, chirps, persistence; all earlier browser tests re-run (adapted
  to the new controls) with no page errors; contrast audit of all five
  themes including menus, tooltip and dialogs.

### 2026-12-22: Abandoned ideas file (`development_claude`)

Commit `4ca3402` "Docs: abandoned ideas file".

- New [docs/abandoned_ideas.md](../abandoned_ideas.md): each dropped idea
  with its title and reason for abandonment. Seeded with the spectrum view.
- Rejected ideas now move there from brainstorming instead of going into the
  design process, which links to it. Updated `brainstorming.md`,
  `dev_docs.md`, `CLAUDE.md`, the design process and the README.
- Documentation only; no code changed.

### 2026-12-22: Brainstorming file (`development_claude`)

Commit `6778e73` "Docs: brainstorming file for ideas not built yet".

- New [docs/brainstorming.md](../brainstorming.md): ideas for workspaces,
  sources, analysis, obstacles, the Doppler Zone and the simulation, each with
  a rough size and notes on how it could be built, plus parked ideas.
- Process: an idea is removed from the file when it is implemented (it is then
  documented like any feature) or rejected (with the reason in the design
  process). Added to `dev_docs.md`, `CLAUDE.md` and the README.
- Documentation only; no code changed.

### 2026-12-22: Wave speed, 100 Hz, Doppler obstacles, resizable panels (`development_claude`)

Commit `66f7dbf` "Wave speed setting, 100 Hz sources, obstacles in the Doppler Zone and
resizable side panels".

- **Wave speed**: a global setting in the Tank panel, 50–1000 mm/s (default
  300). The time step follows it, so the grid behaves the same at every speed;
  wavelengths, the path speed limit (2 × wave speed), Mach readouts and the
  waveform history follow. Saved with the page; changing it restarts the waves.
- **Frequencies up to 100 Hz** for sources and FDM tones. The wavelength line
  warns when a tone is under 6 mm per wavelength and suggests raising the wave
  speed; the Tank panel shows the highest sharp frequency.
- **Obstacles in the Doppler Zone**: the material menu and all five obstacle
  shapes (Shift+L and Shift+C for Line and Circle there). New preset: *Moving
  source behind a slit*. Doppler presets now set speeds as Mach numbers.
- **Resizable side panels**: drag the inner edge of the tools or Properties
  panel; double-click resets; remembered.
- Docs updated: user manual, code explanations (constants, objects, paths,
  scope, presets, inspector, app, index.html, style.css, overview), design
  process.
- Verified: wave-speed scaling in Node (f·λ within 0.35% of the set speed at
  150, 300, 600 and 1000 mm/s; identical line-source amplitude; Doppler at
  600 mm/s within 0.2% of theory; 100 Hz propagation measured at three
  speeds); browser tests of the Doppler obstacle tools and keys, tooltips per
  workspace, the slit preset, the 100 Hz warning, wave speed controls and
  clamping, path speed limit, Mach-scaled presets, panel dragging, clamping,
  collapse, double-click reset and reload; contrast audit; all earlier browser
  tests re-run with no page errors.

### 2026-12-22: Themes, selection tools and the Doppler Zone (`development_claude`)

Commits `25c1c90` "Themes, selection tools and the Doppler Zone workspace" and
`91b205d` "Docs: themes, selection tools and the Doppler Zone".

- **Themes**: one shared design for all themes; Midnight restyled to match
  White & Red. New: Black & White, High contrast, and Custom (four colour
  pickers, everything else derived, live contrast readout, remembered).
- **Selection**: Box select (M), Lasso select (O) and a Delete tool (D) in
  both workspaces; Shift+click; move, duplicate, delete and rotate several
  objects at once.
- **Doppler Zone**: a second workspace with its own objects and tank. Draw
  paths with Line (L), Circle (C), Pen (G) and Free draw (F); a path can carry
  a point source or receiver moving at constant speed or with acceleration,
  sweeping or oscillating, forwards or in reverse. Stationary point sources and
  receivers; five presets (passing source, Mach cone, circling source, moving
  receiver, accelerating source).
- **Saved state**: both workspaces and the custom colours are saved; older
  saves load into the Ripple tank.
- New file `js/model/paths.js`; docs updated (user manual, code explanations
  including a new `paths.js` document, design process).
- Verified: Doppler shifts within 1% of theory at Mach 0.2–0.4; motion
  kinematics; browser tests of every drawing tool, carrier settings, box and
  lasso select, group move, delete tool, Shift+click, duplicate, workspace
  switching, reload of both workspaces, old-save migration, the 3D view in the
  Doppler Zone, pen handle editing; contrast audit of all five themes; all
  earlier browser tests re-run and passing.

### 2026-12-22: Code explanations split per file (`development_claude`)

Commit `00daf10`: "Docs: code explanations as an overview plus one document per file".

- Replaced `DevDocs/code_explanations.md` with the folder
  [`DevDocs/code_explanations/`](code_explanations/README.md): an overview
  (architecture, load order, the `RT` namespace, units, data flow, the frame
  loop, a checklist for new object types) and one detailed document per source
  file, mirroring the source tree.
- Updated the links in `dev_docs.md`, `CLAUDE.md` and `design_process.md`.
- No code changes.
- Verified: every relative link and anchor resolves; descriptions checked
  against the code.

### 2026-12-22: Documentation (`development_claude`)

Commit `1606747`: "Add documentation: user manual, contributor rules, developer docs".

- Added `docs/`: the [user manual](../USER_MANUAL.md),
  [contributor instructions](../instructions.md), [Claude's
  instructions](../CLAUDE.md), the [developer docs](../dev_docs.md) and this
  `DevDocs/` folder (design philosophy, design process, code explanations,
  update notes).
- Linked the docs from the README.
- No code changes.
- Verified: links between documents checked; manual checked against the code
  (tools, keys, settings and ranges, presets).

### 2026-12-22: Simulator copied in (`development_claude`)

Commit `2d34adf`: "Add ripple tank simulator".

- Copied `index.html`, `css/`, `fonts/` and `js/` from the Public repository's
  `ripple-tank-simulator` branch (`html/ripple-tank` at `cf3f20f`), byte for
  byte. Left out the old detailed README (its content now lives in `docs/`) and
  a stray test screenshot.
- Verified: files identical to the source commit; page loads with no errors.

### 2026-12-22: Repository created (`main`)

Commit `30b2506`: "Initial commit: README".

- A brief README describing the project.

## Earlier history (Public repository, `ripple-tank-simulator` branch)

The simulator was first developed in `tahmeedKENJI/Public` under
`html/ripple-tank/`. Those commits are not in this repository's history; they
are summarised here.

### 2026-12-21: Gridlines, snap to grid and rotation snap (`cf3f20f`)

- Gridlines in the 2D view with spacing and an opacity slider; snap each
  object's pivot to the grid; snap rotation to a typed interval; Alt bypasses
  snapping; pivot marker on the selected object. Settings saved with the page.
- Verified: browser test of placing, dragging, Alt-drag, rotate handle, Q/E and
  the slider with snapping; reload keeps the settings; contrast audit passed.
- Note: this commit also re-added a stray test screenshot (`wr_lens.png`) to
  that branch. It was not copied into this repository.

### 2026-12-21: Keep the tank across page refreshes (`0384080`)

- Objects, tank size and settings saved to `localStorage` about once a second
  and on page hide; restored on load; broken data falls back to the default
  preset.
- Verified: change everything, reload, compare state; corrupt and partial saved
  data handled.

### 2026-12-21: Laser source (`f679ea5`)

- New laser source: Gaussian beam, adjustable width, collimated or focused (key
  K); "Laser through a glass block" preset. Rotate handles keep angles within
  ±180°.
- Verified: beam widths within 5% of Gaussian-beam theory; backward leakage
  under 1%; focal shift matches theory; UI test of placing and every handle.

### 2026-12-21: PML edges and matched opaque absorber (`e17501a`)

- Solver rewritten in first-order staggered form with a perfectly matched layer
  at the edges; opaque obstacles became matched absorbers.
- Verified: edge echo down from 6–48% to about 0.001%; opaque reflection down
  from 29–61% to 1–3%; open-water results match the old solver to 1e-6.

### 2026-12-21: Multi-tone (FDM) sources (`c7cb8fb`)

- Up to 8 extra tones per source; Multi-tone (FDM) preset.
- Verified: per-tone signals sum exactly to the total; two-tone line source
  equals the sum of single-tone runs.

### 2026-12-21: Receiver arrays and fixed waveform range (`b6e2c96`)

- Receiver array (stacked traces or image); waveform range auto per lane,
  shared or fixed.

### 2026-12-21: Remove stray screenshot (`10f98d5`)

- Removed a test screenshot committed by mistake.

### 2026-12-21: Light theme reworked for legibility, "White & Red" (`64de07a`)

- Plainer design, Schibsted Grotesk, higher contrast, three-stop wave colours
  with a Flat picker.
- Verified: contrast audit, every text element at least 4.5:1 and 12 px.

### 2026-12-21: Theme documentation (`3606d5c`)

- README section on themes.

### 2026-12-21: Theme system with a new light theme (`cbb80b3`)

- Theme switching; first white-and-red ("Ivory & Crimson") theme alongside
  Midnight.

### 2026-12-21: Slower default speed, collapsible panels, 2D zoom, 3D pan (`eddf8c2`)

- Speed as a fraction of real time (default 0.10×); collapsible panels; scroll
  to zoom and pan in 2D; camera panning in 3D.

### 2026-12-21: Line source, number inputs, resizable tank, wave colours (`618af06`)

- Line source (plane waves); number boxes beside sliders; resizable tank; peak
  and trough colour pickers.

### 2026-12-21: First prototype (`c068f70`)

- Point, linear array and parabolic headlight sources; receivers with
  waveforms; reflective, opaque and refractive obstacles (line, parabola, box,
  circle, lens); 2D and 3D views; presets.
