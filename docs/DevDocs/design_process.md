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

