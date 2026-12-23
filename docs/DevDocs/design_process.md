# Design process

How features are designed and checked, followed by a record of the main design
decisions so far and the measurements behind them. Add to the record whenever a
decision is made that a future developer would otherwise have to rediscover.

Ideas that were dropped without being built are not recorded here: they are in
[abandoned_ideas.md](../abandoned_ideas.md), each with the reason. Ideas not
yet built are in [brainstorming.md](../brainstorming.md).

## How a feature is designed

1. **Pin down the request.** What should the user be able to do, and what would
   a real ripple tank do? If the request is ambiguous in a way that changes the
   result, ask the owner; otherwise pick the natural analogue and say so.
2. **Find its place in the structure.** Most features touch the same points:
   a type in `objects.js` (defaults, geometry, emitters, handles, hit test,
   schema), drawing in `render2d.js` (and `render3d.js` if it shows in 3D), a
   tool button and key, a preset if it deserves a demo, and the docs. See
   [the code explanations](code_explanations/README.md).
3. **Decide how to measure it** before building it, for anything physical:
   which quantity, compared with what theory or reference run, and what counts
   as good enough.
4. **Build the smallest version that works**, then measure. If the numbers are
   off, find out why before polishing.
5. **Look at it.** Screenshots in both themes, at normal size and zoomed, with
   the feature selected and not.
6. **Re-check what it could break**: the earlier browser checks, saved state,
   both themes, the contrast audit.
7. **Write it down**: user manual, code explanations, this record, update notes.

## Decision record

Newest last. Each entry: the problem, what was decided and why, and the
evidence.

### Solver: 2D wave equation on a 1 mm grid

- **Decision**: solve `u_tt = c² ∇²u` with explicit finite differences on a
  1 mm grid. Wave speed 300 mm/s (0.3 m/s), time step 1/600 s, so the Courant
  number is 0.5 (stable up to 1/√2). Frequencies 3–40 Hz give wavelengths of
  100 down to 7.5 mm, at least 7.5 cells per wavelength.
- **Why**: real ripple tanks run at 5–30 Hz with wavelengths of a centimetre or
  two; a 1 mm grid resolves that well on a CPU at interactive speed.
- **Refraction** is a lower local wave speed, `c/n`, with *n* limited to
  0.75–3 by stability and resolution.

### Sources are soft

- **Decision**: sources add a weighted signal to a small Gaussian patch of
  cells instead of forcing the cells to a value.
- **Why**: a hard source acts like an obstacle and scatters incoming waves. A
  soft source is transparent, so sources can sit anywhere, even in another
  source's beam.

### Display compression

- **Decision**: map heights through `tanh(gain × height)` onto a colour scale.
- **Why**: amplitudes near a source are much larger than diffracted waves far
  away; linear colour either clips the source or hides the diffraction.

### Line source: one-sided plane waves

- **Problem**: a single driven strip radiates equally both ways.
- **Decision**: a second strip a quarter wavelength behind, driven inverted and
  delayed by its travel time. Backwards the two cancel; forwards they add.
  Drive scaled by frequency (`0.06 × f / 15` per unit length) so the plane-wave
  amplitude stays near 0.8 × amplitude at every frequency. Custom-length lines
  get softened ends to limit edge diffraction.
- **Evidence**: backward leakage about 1% (with a reflection-free edge; earlier
  figures of about 4% were mostly edge echo).

### Playback speed as a fraction of real time

- **Problem**: the first version ran a fixed number of steps per frame, too
  fast at start-up and dependent on the display's refresh rate.
- **Decision**: speed is a fraction of real time (0.01×–1×, logarithmic slider,
  default 0.10×). Each frame accumulates `speed × frame time / time step`
  steps, capped at 20 per frame so big tanks slow down instead of freezing.

### Themes and legibility

- **First attempt** at a white-and-red theme used tracked capitals, an italic
  display wordmark, hairline rules and an accent bar. Owner feedback: it felt
  machine-made, and some text was hard to read.
- **Decision**: strip the ornaments, use one plain but characterful typeface
  (Schibsted Grotesk, bundled, SIL Open Font License), sentence case, one red,
  dark ink on white. Make legibility a checked requirement: every text element
  at least 4.5:1 contrast and 12 px, verified by an in-browser audit.
- **Detail**: tabular figures in this font spaced out punctuation ("0 . 10"), so
  they are off.
- **Wave colours**: a two-colour peak/trough scale tinted still water pink in
  the light theme. A three-stop scale (trough → flat → peak) fixed it, and
  added the *Flat* colour picker.

### Receiver arrays

- **Decision**: a line of probes recorded as separate channels, shown either as
  stacked traces (wiggle plot) or as an image (element × time) in the wave
  colours.
- **Why**: stacked traces show wavefront tilt and arrival times; the image shows
  interference fringes across many elements at once.
- **Fixed vertical range**: receiver lanes can share one scale or use a fixed
  ±value so amplitudes compare directly; source lanes always auto-scale, since
  drive signals are not comparable with surface heights.

### Multiple frequencies (FDM)

- **Decision**: every source carries a main tone plus up to 8 extra tones; the
  signal is their sum under one shared envelope, so the parts add up exactly to
  the whole. In pulse mode each tone gets its own burst, all centred together.
- **Line sources** need a separate strip pair per tone: a single quarter-wave
  spacing for one frequency cancels the forward wave at twice that frequency.
- **Evidence**: per-tone signals sum to the total within 1e-16; a 15 + 30 Hz
  line equals the sum of the two single-tone lines (forward 0.699 / 0.659,
  backward 0.008 / 0.006).
- **Bug caught**: sources shared one default `tones` array through a shallow
  copy; `create()` now gives each source its own copy.

### Absorbing edges: from sponge to PML

- **Problem**: after running for a while, waves looked distorted. Cause: the
  absorbing edge was a 30-cell damping sponge, and damping that ramps up over a
  wavelength or two looks to the wave like a change of medium, so part of the
  wave reflects.
- **Measured** (probe signal minus the same run in a huge tank where no echo
  returns, as a fraction of a perfect mirror's echo): the sponge reflected
  6.5% at 30 Hz up to 48% at 6 Hz. Mur boundary conditions plus sponge variants
  only reached 4–30%.
- **Decision**: rewrite the solver in first-order form (height `p` at cell
  centres, velocities on the faces of a staggered grid) and use a split-field
  perfectly matched layer: 30 cells, cubic profile, target reflection 1e-5.
- **Evidence**: edge echo about 0.001% at every frequency tested, head-on, at
  45° and into a corner. In open water the new solver matches the old one to
  1.2e-6 against a peak of 1.245, so speeds, refraction and source calibration
  are unchanged. Cost rose from 0.64 to 1.11 ms per step at 400 × 250 and from
  5.8 to 9.2 ms at 1000 × 800.
- **Source injection**: in first-order form a forcing on `u_tt` enters `p` as
  its running sum, so each emitter keeps an accumulator; that preserved the old
  calibration exactly.

### Opaque obstacles: a matched absorber

- **Problem**: opaque obstacles were damping regions too, and reflected 29–61%,
  behaving half like mirrors.
- **Decision**: apply the same damping to height and velocity, which keeps the
  material's impedance equal to open water's, and blur the mask into a short
  ramp. Damping strength 0.6 per step.
- **Evidence**: about 1–3% reflected, nothing transmitted even through 8 mm.
  At 0.3, 0.5% leaked through, so 0.6 was kept.

### Laser source

- **Decision**: a one-sided strip pair (as for the line source, per tone)
  weighted across its aperture by a Gaussian, exp(−y²/w₀²), with the beam width
  defined as the 1/e² intensity diameter 2w₀. Focusing delays each 1 mm row so
  every row arrives at the focus together; this works for pulses too. Default
  30 Hz and 50 mm, a compromise between beam spread and numerical dispersion.
- **Why not thinner**: a real laser is thousands of wavelengths wide. At
  wavelengths of 7–100 mm a beam spreads at about λ/(πw₀). That is physics,
  documented rather than hidden.
- **Evidence**: at 30 Hz, a 50 mm beam measured 57 / 74 / 96 / 120 mm wide at
  100 / 200 / 300 / 400 mm, within 5% of Gaussian-beam theory (56 / 71 / 91 /
  114). Backward leakage under 1%. An 80 mm beam focused at 200 mm reached a
  30 mm waist near 160–180 mm, matching the theoretical focal shift (173 mm).
  Cost: under 0.1 ms per step normally, 0.3 ms for a 200 mm focused beam with
  four tones.
- **Side fix**: a rotate handle placed behind an object produced angles like
  −315°; rotate handles now wrap angles into ±180°.

### Saved page state

- **Decision**: serialise the objects and settings to `localStorage` about once
  a second (only when the serialised text changed) and when the page is hidden
  or closed; restore on load. The wave field itself is not saved.
- **Why**: hooking every possible mutation is fragile; comparing a snapshot is
  cheap (a few kilobytes) and catches every change.
- **Robustness**: restored objects are rebuilt from their type's defaults first
  (so older saves gain new fields), unknown types are skipped, and unreadable
  data falls back to the default preset.

### Grid and snapping

- **Decision**: gridlines from the tank's top-left corner, a stronger line
  every fifth, lines thinner than 5 px apart left out. Snapping applies to each
  object's pivot (its own origin), so the snapped point is the one the object
  rotates about. Rotation snap rounds any angle change from handles, the
  rotation slider and Q/E. Alt bypasses snapping for one drag.
- **Choices**: a typed rotation value is used exactly (an explicit number
  should not be overridden); resizing does not snap (only translation and
  rotation were asked for).

### One design, five themes

- **Request**: make Midnight look like White & Red, and add Black & White,
  High contrast and a Custom theme.
- **Decision**: White & Red's design (square controls, sentence case,
  Schibsted Grotesk, the slider and select styling) became the base for every
  theme, with all its hard-coded colours turned into CSS custom properties
  (`--accent-text`, `--on-accent`, `--accent-strong`, `--active-bg`,
  `--danger-dim`, `--select-arrow`, `--bw`, `--fs`…). Each theme is now only a
  block of variables, so the five cannot drift apart.
- **Black & White** follows the request literally: black where White & Red is
  white, white where it is red. Still water is black, crests white, troughs
  grey (so peaks and troughs stay distinct); sources and receivers are shades
  of grey.
- **High contrast**: pure black and white with yellow for state, 2 px borders,
  larger text, filled yellow selections with black text, vivid wave colours
  (yellow / black / cyan).
- **Custom**: the user picks background, panel, text and accent; everything
  else is derived (`buildCustom` in themes.js). Secondary text is pulled toward
  the text colour until it reads at 4.5:1 on both the panel and the selection
  background, and a live readout warns when the chosen colours fall below
  4.5:1.
- **Evidence**: an in-browser audit of every visible text element in both
  workspaces, with an object selected and with a multi-selection: minimum
  contrast 5.48:1 (Midnight), 5.08:1 (White & Red), 7.38:1 (Black & White),
  10.27:1 (High contrast), 4.5:1 or better for text in Custom (two object-list
  icons in object colours measure 3.3–3.8:1, above the 3:1 needed for
  graphics); nothing under 12 px; no upper-case labels. The audit first caught
  yellow icons on High contrast's yellow selected rows, and Custom's secondary
  text at 4.37:1 on selected rows; both were fixed.
- **Top bar**: the extra workspace switch needed 1550 px. Hiding the
  "prototype" tag below 1600 px and narrowing the sliders brings it to one row
  at 1500 px (High contrast, with larger text, wraps to two).

### Multi-selection and the selection tools

- **Decision**: the app keeps a `selection` list; `selected` returns the
  object only when exactly one is selected, so handles and the full Properties
  form appear only then. Box and lasso select test each object's **pivot**:
  one simple rule for every type, including long lines and paths.
- **Group move**: the dragged object's pivot follows the pointer and snaps;
  the others keep their offsets, so a snapped group stays rigid.
- **Delete tool**: click or sweep, so many objects can be cleared in one
  stroke; the target is highlighted in the accent colour first.

### Doppler Zone

- **Request**: a separate workspace with drawing tools (line, circle, pen,
  freehand); a path carries a point source or receiver; constant velocity or
  acceleration; sweep or oscillate replay.
- **Workspaces**: two object lists and tank sizes, one simulation and one set
  of renderers. Switching stores one list and loads the other; the waves
  restart. A CSS attribute (`body[data-ws]`) shows each workspace's tools.
- **Paths as objects**: a path is an ordinary record (type `path`) whose kind
  follows what it carries, so selection, moving, rotation, duplication, the
  scope and saving all work without special cases. Shapes are stored in the
  path's local frame and sampled into a dense arc-length polyline for motion.
- **Moving source model**: the source keeps its running sum of the signal and
  injects it at its current position each step. That is a moving mass source,
  the standard moving monopole of acoustics; its Doppler shifts match theory
  (below). The alternative, a per-cell running sum, would leave a constant
  residue in every cell the source passed.
- **Kinematics**: each pass starts at the set speed; acceleration changes the
  speed during the pass, capped at 600 mm/s (Mach 2, and one cell per step).
  A decelerating carrier that stops ends its pass there. Sweep restarts at the
  start (a closed path loops); oscillate turns round at each end.
- **Stationary point sources and receivers** were added to the Doppler Zone
  too: without them there is nothing still to hear a moving source with.
- **Evidence** (Node harness, zero-crossing frequency at the receiver):

  | Case (20 Hz) | Measured | Theory |
  |---|---|---|
  | Source at Mach 0.2, ahead / behind | 25.05 / 16.66 Hz | 25.00 / 16.67 Hz |
  | Source at Mach 0.4, ahead / behind | 33.71 / 14.27 Hz | 33.33 / 14.29 Hz |
  | Source at Mach 0.6, ahead / behind | 52.81 / 12.49 Hz | 50.00 / 12.50 Hz |
  | Receiver at Mach 0.4, away / towards | 11.95 / 28.05 Hz | 12.00 / 28.00 Hz |

  At Mach 0.6 the wave ahead is squeezed to a 6 mm wavelength, below the
  grid's ~8 mm limit, where numerical dispersion slows it; documented as a
  limit. A 20-second oscillating source stayed bounded with no drift. Motion
  checks: sweep, oscillate, reverse, s = ½at² under acceleration, stopping
  under deceleration, circle loops (length within 0.03% of 2πr), speed cap.

### Wave speed setting

- **Request**: a global setting for the wave speed.
- **Decision**: keep the Courant number at 0.5 and change the length of a
  step, `DT = 0.5 / c`, rather than change `C2`. The solver works in cells and
  steps, so it is untouched; only the conversions between steps and seconds
  change (source signals, path motion, delays, the clock, the scope). The
  alternative, a variable `C2` at a fixed `DT`, would cap the speed at
  Courant 1/√2 (about 420 mm/s at 1/600 s, less inside slow materials) and
  make dispersion differ from one speed to the next.
- **Consequences**:
  - a scene at speed *c* and frequency *f* is step-for-step the same as one at
    300 mm/s and 300·*f*/*c*;
  - per simulated second, cost grows with the speed (2*c* steps); playback at
    1× may fall behind real time, which the clock makes visible;
  - everything time-based must read `RT.const.DT` and `C_CELLS` live. The
    line-source drive, which scaled with *f*, now scales with cycles per step
    (*f*·DT), so its amplitude does not depend on the speed;
  - the waveform history (`HISTORY`) scales with the speed so it still covers
    6.8 s, and the recorder is rebuilt when the speed changes;
  - the path speed limit becomes `2c` (Mach 2, still one cell per step).
    Doppler presets give speeds as Mach numbers so they stay meaningful.
- **Range**: 50–1000 mm/s. Below 50, the useful frequencies (3 Hz and up) are
  too short for the grid; above 1000, a big tank cannot keep up even at slow
  playback speeds.
- **Evidence** (Node harness, wavelength chosen as 20 mm at each speed):

  | Speed | f | λ measured | f·λ | Line-source amplitude |
  |---|---|---|---|---|
  | 150 mm/s | 7.5 Hz | 19.93 mm | 149.5 mm/s | 0.738 |
  | 300 mm/s | 15 Hz | 19.93 mm | 299.0 mm/s | 0.738 |
  | 600 mm/s | 30 Hz | 19.93 mm | 598.0 mm/s | 0.738 |
  | 1000 mm/s | 50 Hz | 19.93 mm | 996.7 mm/s | 0.738 |

  The 0.35% shortfall is the grid's dispersion at 20 cells per wavelength, the
  same at every speed. Doppler at 600 mm/s, Mach 0.4, 40 Hz: 66.55 / 28.55 Hz
  ahead and behind, against 66.67 / 28.57 Hz in theory.

### Frequencies up to 100 Hz

- **Request**: source frequencies up to 100 Hz (was 40).
- **The limit is the grid, not the time step.** With 1 mm cells and Courant
  0.5, a wave along an axis is about 1% slow at 10 cells per wavelength, 3.5%
  at 6, 14% at 4. At 3 cells (*f*·DT = 1/6) it reaches the scheme's cut-off
  and stops propagating along the axes. At the default 300 mm/s, 100 Hz is
  exactly that 3 mm cut-off. Measured at 100 mm from a 100 Hz point source:
  RMS 1.2e-3 at 300 mm/s, 5.2e-2 at 600 mm/s, 9.2e-2 at 1000 mm/s, where the
  measured wavelength is 9.88 mm against 10 nominal.
- **Decision**: allow 100 Hz everywhere (main frequency and FDM tones), and
  rather than hide the problem, warn under the wavelength line whenever a tone
  is under 6 cells per wavelength, saying to raise the wave speed. The Tank
  panel shows the highest sharp frequency for the current speed. A finer grid
  was the alternative: halving the cell size costs 8× (4× cells, 2× steps),
  too much for the default.

### Obstacles in the Doppler Zone

- **Request**: the obstacles in the Doppler Zone.
- **Decision**: one shared Obstacles group (material menu plus the five
  shapes) outside both workspace groups, not a second copy. A copy would
  duplicate the `#material` id and repeat the earlier problem of a hidden
  duplicate button catching clicks. Obstacles stay still; only path carriers
  move.
- **Keys**: `L` and `C` already draw paths in the Doppler Zone, so the obstacle
  Line and Circle use Shift+L and Shift+C there. Key lookup tries the exact
  key first, then lower case, so Shift+L in the Ripple tank still means Line.
  Tooltips show each workspace's key (`data-keys`).
- **New preset**, *Moving source behind a slit*: the slit re-radiates what
  reaches it, so the receiver beyond hears the Doppler shift of the source's
  motion relative to the slit, not to itself. Measured 12.2–18.8 Hz, against
  about 12.1–19.7 Hz for the largest line-of-sight speed (Mach 0.24) at the
  ends of the path, where zero-crossing periods average over the turn.

### Resizable side panels

- **Request**: make the side panels resizable.
- **Decision**: a grip between each side panel and the stage, as a flex
  sibling with negative margins, so it does not scroll with the panel's
  content or take layout space. The width goes into a CSS variable (`--w`), so
  the collapsed rule (30 px) still wins without `!important`. Limits (170–440
  and 240–620 px, and at least 360 px left for the stage) stop a panel from
  squeezing the tank away; double-click restores the default; widths are saved
  with the other panel settings.

### Menu bar, ribbon and a slimmer tools panel

- **Request**: a menu bar (File, Edit, View, Create, Workspace, Preferences,
  Help), a ribbon of icon controls with floating labels for the grid and
  simulation settings, and a tools panel that keeps only the editing and
  creation tools.
- **Menus are data**: `app.menuDefinition()` returns the menus as items whose
  state (checks, disabled, preset lists) is read each time a menu opens; a
  small generic component (`menus.js`) renders them with keyboard support.
  The alternative, static markup kept in step with the state by hand, was
  the source of most of the earlier "button shows the wrong state" bugs.
- **Icons**: inline SVG line icons drawn with `currentColor`, so every theme
  (including High contrast and Custom) colours them without image files,
  and the page still works from `file://`. Unicode glyphs were considered
  but render differently per platform.
- **Labels**: a custom tooltip (`data-tip`) instead of the native `title`,
  because native tooltips are slow, cannot be themed and do not appear on
  keyboard focus. The same text is the control's `aria-label`.
- **What moved where**: playback, grid and snapping, wave speed, playback
  speed, gain, edges and tank size to the ribbon; theme and colours to
  Preferences (a colours dialog); presets to File; the workspace switch to
  Workspace (with its name shown on the right of the menu bar); help text to
  a shortcuts dialog. The workspace badge keeps the current workspace
  visible.
- **Contrast**: the High contrast theme's `--accent-text` is black (for text
  on yellow). The first menu styling used it on the dark open-menu button
  and for the submenu arrow, measuring 1.2:1; highlighted menu parts now
  always pair `--accent-dim` with `--accent-text`. The audit (every text
  element, open menus and submenus, tooltip, dialogs, in all five themes)
  then measured at least 5.08:1 (10.27:1 in High contrast).

### Presets in and out, and restoring defaults

- **Save preset** stores one workspace's tank (size and objects) under a
  name, in the browser (`rt.presets`) or as a downloaded `.rtpreset.json`
  file; **Load preset** offers built-ins, saved presets and files. A preset
  remembers its workspace and opens there, because paths only make sense in
  the Doppler workspace. Loaded objects get fresh ids, so they never clash
  with objects in other workspaces.
- **Restore defaults** clears the saved scene and panel layout and reloads,
  rather than resetting state piece by piece in place: a reload is the one
  path that is certain to give exactly a first start. Theme, custom colours
  and saved presets are kept, because they are preferences and work, not
  layout.

### Viewports

- **Request**: View > Add viewport.
- **Decision**: up to two extra panes beside the main view, each a 2D view
  (own zoom and pan, fully editable) or a beam pattern. The pointer code was
  generalised so every 2D view can edit: each event sets the app's "current
  2D view", and a drag stays with the view it started in. A second 3D view
  was left out (another WebGL context and height-field upload per frame for
  little gain); it is in the brainstorming file.

### Partly reflective material

- **Request**: a partial reflectivity option for obstacles.
- **Physics**: in this solver a reflective wall holds the surface height `p`
  at 0. Damping `p` alone in a layer much thinner than a wavelength acts as a
  resistive shunt across the water, and a shunt reflects the same fraction at
  every frequency: with total damping *s* summed across the layer (Courant
  0.5), the reflected amplitude is *s* / (1 + *s*), the rest passes, and as
  *s* grows the layer becomes the `p = 0` wall. So the material is defined by
  its reflectivity R, with *s* = R / (1 − R).
- **First attempt, rejected**: spreading the damping across the drawn
  thickness. Measured for a 50% setting: 55% / 41% at 15 / 30 Hz for a 3 mm
  wall, and 23% / 11% for a 10 mm wall. A thick lossy layer is not a thin
  sheet.
- **Decision**: a wall (line, parabola, open freehand) is a one-cell sheet
  along its centre line, whatever its drawn thickness; a solid (box, circle,
  lens, filled freehand) has a one-cell reflecting skin over an absorbing
  inside (an unblurred matched-absorber ramp), so it reflects R and absorbs
  the rest. The sheet is as wide as |nx| + |ny| of the curve's normal (so a
  diagonal sheet has no gaps), and its damping is divided by that width.
  p-only damping is integrated exactly (`exp(−σ)`), because the
  semi-implicit factor turns negative above σ = 2.
- **Measurement**: a new image-method test (point source, long wall, the
  reflected wave as the difference with and without the wall, compared with
  the free field at the image distance) first checked out on known cases: a
  reflective wall measured 1.004 and an opaque block 1%. (The plane-wave test
  used first was unreliable: a full-width line source in a short tank is
  disturbed by the absorbing top and bottom edges.)

  | Case | Setting | 15 Hz R / T | 30 Hz R / T |
  |---|---|---|---|
  | Wall, straight on | 10% | 10.1 / 89.9 | 10.4 / 89.6 |
  | | 50% | 50.2 / 49.8 | 51.0 / 49.0 |
  | | 90% | 90.1 / 9.9 | 90.5 / 9.6 |
  | Wall tilted 20° | 50% | 48.5 / 48.7 | |
  | Wall tilted 45° | 25 / 50 / 75% | 24.4 / 48.6 / 71.5 | |
  | Box (solid) | 10 / 50 / 90% | 9.4 / 50.0 / 90.1, T 0 | 10.5 / 51.0 / 90.5, T 0 |

  Before the width correction a 45° wall reflected 57% at a 50% setting.
  No further calibration was needed (`SHEET_CAL` = 1).

### Moving obstacles

- **Request**: moving obstacles, in the Doppler workspace only.
- **Decision**: a path can carry an obstacle (line across the direction of
  travel, box, or circle, in any material). Re-rasterising the whole tank
  every step would cost a full coefficient pass (milliseconds per step), so
  the solver gained `applyDynamic`: the moving obstacles' cells are stamped on
  top of the static media, the cells they left get their saved static values
  back, and only changed cells (and their neighbours' faces) are recomputed.
  The cost follows the obstacles' area. A cell that becomes a wall has its
  surface zeroed. Moving opaque obstacles use an unblurred depth ramp, since
  the static blur would need the whole grid.
- **Evidence**: a mirror moving towards a still 15 Hz source at Mach 0.2
  returned 22.56 Hz (theory *f* (1 + β) / (1 − β) = 22.50 Hz), measured on
  the reflected wave alone (the run with the mirror minus the run without).
  A first attempt at this test measured nothing because the echo arrived
  after the measurement window; the window now starts after the echo's
  computed arrival time.
- **Limit**: the obstacle covers whole cells, so it moves in 1 mm steps.

### Sources and receivers on a curve

- **Request**: point sources along a curve, with the number of sources as a
  setting and their positions interpolated along it; pivot at the curve's
  start; the same for receivers.
- **Decision**: two new types (`curvesrc`, `curverx`) that reuse the path
  geometry (line, circle, pen, free draw, dense arc-length polyline), with a
  `pivotAt: 'start'` flag: the circle's centre moves to (−r, 0) so its start
  is the pivot, and no handle sits on the pivot. Elements are spaced equally
  by arc length (closed curves do not repeat the first). One curve shape
  picker serves both tools. Sources can be steered with per-element delays
  (distance along the steering direction / wave speed), the standard
  phased-array rule, which also works for pulses and chirps.
- **Bug found by measurement**: the first version delayed elements the wrong
  way (−(r·û)/c), and steering to 30° came out at −30°. Elements further
  along the steering direction must fire later.

### Chirp waveform

- **Decision**: a linear sweep of the main tone, `phase = 2π(f0 t + (f1 − f0)
  t² / 2T)`, with raised-cosine fades at both ends (a quarter of the sweep,
  at most 1.5 periods of the lower frequency) and silence until the next
  repeat. Extra tones are silent during a chirp: summing several sweeps was
  possible but would make the setting harder to explain. One-sided line
  sources and lasers keep their back strip at the start frequency, so they
  leak a little more backwards late in the sweep (documented).
- **Evidence**: the zero-crossing frequency at 0.125, 0.49 and 0.855 s of a
  10 → 40 Hz, 1 s sweep measured 13.76, 24.69 and 35.59 Hz against 13.74,
  24.69 and 35.64 Hz.

### Freehand obstacles

- **Decision**: a wall along a freehand stroke (its thickness a setting);
  a stroke that ends within max(8 mm, 8% of its length) of its start closes
  into a shape, filled by default. Testing found that the stroke simplifier
  (Ramer–Douglas–Peucker) threw away every point of a closed loop: with the
  first and last points equal, every distance to the zero-length chord was
  0. It now measures to the start point in that case. (The same bug affected
  closed freehand Doppler paths.)

### The Far-field workspace and the beam pattern

- **Request**: a workspace whose settings and canvas size make far-field
  effects visible, for communication applications.
- **Problem**: the far field starts at 2 *D*² / λ, beyond any tank for most
  apertures.
- **Decision**: three parts.
  1. A big tank (900 × 700 mm, a compromise between room and speed: about
     5–6 ms per step) and presets with 12 mm waves and apertures of a few
     wavelengths, so 2 *D*² / λ is inside the tank (294 mm for the 8-source
     array). Preset frequencies are computed from the wavelength, so they
     follow the wave speed.
  2. The true far-field pattern from a near-to-far-field transform: a
     running phasor at the chosen frequency on a contour just inside the
     absorbing edge, turned into |F(θ)| with the far-field Kirchhoff
     integral, shown in a beam pattern viewport and optionally over the tank.
     It includes everything in the tank (reflectors, walls, lenses).
  3. A Fraunhofer circle around the selected source, so users can see where
     the far field starts.
- **Evidence** (Node, then live in the app):

  | Case | Result | Theory |
  |---|---|---|
  | Point source | round within 0.7 dB | round |
  | 8 sources λ/2 apart | width 12.4° (12.3° in the app) | 12.7° |
  | Steered to −45° | peak −44.0°, width 17.9° | −45°, 17.9° |
  | Steered to −30° (app) | peak −29°, width 14.7° | −30°, 14.7° |

  The first live version sampled the contour every few points after
  interleaving its sides, which silently dropped two sides: a point source
  then showed a −50 dB null. The sides are now stored one after another.
  The headlight pattern computed offline for the owner earlier (4.5° main
  lobe, −11.9 dB first sidelobes, uniform-aperture theory 4.1° and −13.3 dB)
  used the same transform.
- **Settling**: the average restarts whenever the scene changes; the view
  says "settling…" until waves have had time to cross the tank and be
  averaged over a few periods, and keeps the last pattern meanwhile.

### Snapping while drawing

- **Request**: pen points (and the other draw tools) snap to the grid while
  creating.
- **Decision**: line ends, circle centres and radii and pen points already
  snapped on click; the preview did not, and freehand strokes never did. Now
  a cursor marker shows the snapped point (a diamond) before clicking, the
  pen's rubber band follows it, and freehand strokes start and end on the
  grid (their middle stays free, or a 10 mm grid would make them jagged).

### Bug fixes after the menu-bar release

Reported by the owner after the previous push; each now has a regression
test in `tests/regression/` that was run against the old code and failed
there.

| Bug | Cause | Fix |
|---|---|---|
| Reflectivity 0 % froze the view until a reload | A partly reflective *wall* at 0 % has zero sheet damping, so the code took the branch meant for solids and read their depth map, which walls do not build (null). The exception escaped the frame loop, which had already skipped its `requestAnimationFrame`, so animation stopped; the save at the end of the frame never ran either, which is why a reload "fixed" it. | Choose the branch by shape (wall or solid), not by the damping value. The frame loop now asks for the next frame first and catches errors (logged once, kept in `app.lastError`), so one bad object can no longer stop the page. |
| Create › Paths stayed disabled in the Doppler workspace | `menuDefinition()` runs once, when the menu bar is built (in the Stationary workspace). The Doppler test was a variable computed then, not when the menu opens. | Read the workspace inside the menu's `items` function (`isDoppler()`). Documented as a pitfall in the app's code explanation. |
| No indication of where the beam pattern is measured | The contour was never drawn. | The 2D view draws it (dotted, labelled) in the Far-field workspace and whenever a beam pattern is shown, and the beam viewport says where its numbers come from. |
| The far-field circle only showed for linear arrays | It was drawn only for a selected source with an "aperture"; point sources had none (D = 0 gave no circle), and with nothing selected nothing was drawn. | `RT.farFieldStart` (below) gives every source type a start, and the whole scene one when nothing is selected. |

Measured after the fix: a partly reflective wall at 0 % reflects 0.0 % and
passes 100.0 % (a wall that is not there); a solid at 0 % reflects 1.8 % and
passes nothing (it still absorbs).

### Where the far field starts

- **Request**: the far-field boundary for every source, not only linear
  arrays.
- **Decision**: the textbook conditions for the far field are *r* > 2 *D*² / λ,
  *r* ≫ *D* and *r* ≫ λ. For a point-like source the first gives a circle
  smaller than a wave, so the circle is drawn at
  `R = max(2 D² / λ, 2 λ)`, and the label names the rule that set it.
  *D* is the widest span of the radiating parts: a source's aperture (array
  or line length, laser width, headlight aperture, curve-array elements).
  With nothing selected the scene's *D* also counts every obstacle, since
  a lit reflector radiates as part of the system (the *Parabolic dish*
  preset's aperture is its reflector, not its feed). Receivers do not
  count. A full-span line source counts as the tank's diagonal: a plane wave
  has no far field in the tank.
- **Alternatives**: one circle per source at once (cluttered with arrays of
  many elements); only the selected source (the old behaviour, and the
  reported bug).

### The curve rows: a pen for sources

- **Request**: a pen tool for drawing sources.
- **Finding**: sources on a curve could already be drawn with the pen, but the
  only curve-shape picker sat under Detectors, so it read as a receivers-only
  setting.
- **Decision**: one curve row under each group (Sources and Detectors).
  Clicking a shape also picks that group's tool, so the pen for sources is a
  single click. Both rows share one shape choice, which keeps the menus and
  the saved state unchanged.

### An automated test suite

- **Request**: tests, stress tests and regression tests in a `tests/`
  directory, so that bugs like the ones above are caught before they ship.
- **Decision**: a small runner (`tests/run.js`) with no test framework
  dependency, and five suites: unit (Node), physics (Node, measured against
  theory), regression (one per reported bug), browser (Playwright, page
  opened from `file://`), stress (fuzzing, crowded scenes, extreme settings,
  random UI actions). Every browser test fails on any page error, console
  error or error caught by the frame loop. Only the browser tests need
  Playwright; the simulator stays dependency-free.
- **What the stress tests aim at**: the reported freeze came from a property
  value at the edge of its range, so every numeric property of every object
  type is run at its minimum, maximum, 0 and mid-range; every select option
  is tried; 400 random objects with random settings are built and run; and
  in the page every Properties number box gets 0, −1, 10⁹, empty, text and
  other junk.
- **Writing the tests found three test mistakes, and no new app bugs.** A
  pen drawing built with the wrong anchor format. A steered line array
  checked for a single lobe, though it has a mirror lobe (θ and 180° − θ)
  of equal strength. A far-field pattern read before any wave had reached
  the contour (returning nothing is correct there; the test now checks that
  too). The contrast audit treats icon glyphs (tool icons, object-list
  markers) as graphics with a 3:1 minimum, as before; text keeps 4.5:1.
- **Timing** (this container): unit ~10 s, physics ~3.5 min, regression
  ~25 s, browser ~4 min, stress ~4 min.

### The contour while resizing, and its label

- **Report**: expanding the tank did not move the "beam pattern measured
  here" line.
- **Finding**: after a resize (size boxes, or releasing a dragged edge) the
  line and the sampled contour both moved with the tank. But while an edge
  was being dragged, the dashed preview grew and the line stayed at the old
  size until release, and it was clipped to the old rim.
- **Decision**: the line is sized from the drag preview while dragging, and
  drawn outside the tank clip. Its words appear only in the Far-field
  workspace, at the owner's request; in other workspaces a beam pattern view
  still shows the bare line.

### A per-source switch for the far-field label

- **Request**: a checkbox in the source's properties to turn off the
  far-field writing that follows the source.
- **Decision**: a **Far-field label** checkbox (`farLabel`), last in every
  source's settings, shown where the far-field marks are drawn. It hides the
  circle's label only, since that was what was asked; the circle stays. For
  the whole scene (nothing selected) the label shows unless every source has
  it off, so with a single source the box behaves the same either way. The
  workspace's contour label is not a source's and is not affected.
- **Implementation**: the schema gained a checkbox field type (`check:
  true`). Checkboxes skip `objectChanged`: a display setting must not
  restart the far-field average (a regression test checks this).

### Manual pulses

- **Request**: for pulses, a toggle between automatic and manual; in manual
  mode a trigger button sends a single pulse.
- **Decision**: a **Pulses** setting (Automatic (repeat) / Manual (trigger))
  under the pulse waveform. In manual mode *Repeat every* is replaced by a
  **Send pulse** button. Each click records the sim time; the source sends
  the same burst an automatic pulse would, starting then. Trigger times are
  kept outside the object (a `WeakMap`), so they are never saved or copied,
  and Reset waves clears them (sim time restarts at 0). Pressing Send pulse
  while paused queues the pulse at the current time, so stepping frame by
  frame still works. The waveform's name changed from "Repeating pulse" to
  "Pulse", since it no longer always repeats.
- **Evidence**: the drive is exactly 0 until a trigger and after the burst,
  and equals the automatic burst sample for sample (within 1e-9). In the
  solver the water stays exactly still until the trigger, and the front
  reaches a probe 200 mm away at 1.208 s for a trigger at 0.5 s (travel
  time 0.667 s, plus the burst's rise). Arrays and curve arrays fire with
  their steering delays.
- **Not done**: a keyboard shortcut to fire every manual source at once, and
  manual chirps. Both are easy follow-ups if wanted.

### Each workspace keeps its own features

- **Request**: keep each workspace's functionality in that workspace and
  disable it elsewhere; the beam pattern on the tank can stay disabled in
  the other workspaces.
- **Decision**: the objects themselves (sources, detectors, obstacles) stay
  available everywhere, as decided when the Far-field workspace was added.
  The workspace-specific *features* do not:
  - Doppler: paths and the moving things they carry (already Doppler only).
  - Far field: the beam pattern viewport, the beam pattern on the tank, the
    measurement line and far-field circle, and the sources' Far-field label
    setting. Their menu items are greyed out elsewhere, with a tooltip
    saying where they live; `beamWanted` is false outside Far field, so no
    far-field average runs there either.
  - Extra viewports became per workspace (each `spaces[ws]` keeps its list
    of viewport types). Otherwise a beam pattern pane opened in Far field
    would follow you into Doppler. Switching workspace closes this
    workspace's panes and opens the other's; a returning 2D viewport is
    fitted to the tank (its zoom is not kept). Older saves had one list; it
    goes to the workspace that was open, without a beam pattern unless that
    was Far field.
- **Alternatives**: hiding (not closing) foreign viewports, which kept the
  two-pane limit confusing (a hidden pane still counted).

### How the beam pattern is calculated (owner's question)

Recorded here because the owner asked whether the pattern is measured in
the far field when that lies outside the tank. It is not measured there:

1. **Near-field record.** Every step, on a closed rectangle 4 cells inside
   the absorbing layer (and the cells just outside and inside it), the
   field is multiplied by cos ωt and sin ωt and averaged: a complex phasor U
   per point at the chosen frequency (a running mean that becomes a leaky
   average with a 6-period time constant). The normal derivative is the
   central difference of the outer and inner neighbours.
2. **Near-to-far-field transform.** By Green's theorem, if all sources and
   scatterers are inside a closed contour and the outside is homogeneous
   open water, the field on the contour (value and normal derivative)
   determines the field everywhere outside. With the 2D Green's function's
   large-r form, the far field in direction r̂ is, up to a common factor,
   F(θ) = ∮ [ −i k (r̂·n) U − ∂U/∂n ] e^(−i k r̂·r′) dl,
   summed every ⌊λ/6⌋ cells along the contour. |F| is normalised to its peak.
3. **What it means.** The result is the pattern the tank's contents would
   radiate into unbounded open water. It is exact apart from discretisation,
   the PML's small reflections (which re-enter through the contour) and
   transients (hence "settling…"). It ignores anything outside the contour,
   and it is not the field at a finite distance, so receivers inside the
   Fraunhofer circle can read differently.
4. **Checks.** A point source is round within 0.7 dB; an 8-element λ/2
   array is 12.3–12.4° wide (theory 12.7°); steered to 30° / −45° it points
   within 1° and the widths match theory within 0.4° (tests/physics).

### Manual chirps

- **Request**: the same automatic / manual triggering for chirps.
- **Decision**: the same setting and button, labelled for the waveform
  (*Sweeps* and **Send chirp**). The chirp code was split into `sweep()`
  (one sweep) and `chirp()` (automatic repetition), and a manual chirp sums
  one `sweep()` per trigger, so the two modes send identical sweeps (checked
  to 1e-9). The setting key stays `pulseMode`, so a manual pulse source
  switched to chirp stays manual.

