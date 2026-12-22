# Update notes

One entry per stable pushed commit, newest first. Each entry gives the date,
branch, commit (title, plus hash where known), what changed for users, and how
it was verified. See [../dev_docs.md](../dev_docs.md) for what counts as stable.

An entry is written in the same commit it describes, so its hash is filled in
by a later update.

## This repository (`tahmeedKENJI/Ripple_Tank_Simulator`)

### 2026-12-22: Abandoned ideas file (`development_claude`)

Commit "Docs: abandoned ideas file".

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
