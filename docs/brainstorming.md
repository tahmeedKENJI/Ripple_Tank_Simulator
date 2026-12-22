# Brainstorming

Ideas for the simulator that have not been built yet. Nothing here is a
promise or a plan: it is a place to keep ideas so they are not lost.

**How this file works**

- Anyone may add an idea. Contributors other than the owner add ideas through
  an issue (see [instructions.md](instructions.md)).
- When an idea is implemented, **remove it from this file** in the same push.
  From then on it is described in the [user manual](USER_MANUAL.md), the
  [code explanations](DevDocs/code_explanations/README.md), the
  [design process](DevDocs/design_process.md) and the
  [update notes](DevDocs/update_notes.md), like every other feature.
- If an idea is rejected, move it to [abandoned_ideas.md](abandoned_ideas.md)
  with its title and the reason for abandonment, so it is not proposed again
  without new reasons.
- Each idea has a rough size: **S** (an afternoon), **M** (a focused session),
  **L** (several sessions or a new subsystem). The notes on how to build it
  are a starting point, not a design.

## Favourites

The three with the biggest payoff for the effort, because each builds on what
already exists:

1. [Moving obstacles](#moving-obstacles)
2. [Audible Doppler](#audible-doppler)
3. [Intensity map](#intensity-map)

---

## Workspaces

### Acoustics room (L)

Draw a floor plan with walls of different absorption, place a speaker and
listeners, and see echoes build up and die away, with a measured decay time
(reverberation time).

- Reuses the materials, receivers and waveform panel.
- Needs partially reflective walls (see
  [Partially reflective walls](#partially-reflective-walls)) and a decay-time
  readout from a receiver's envelope.

### Optics bench (M–L)

Lenses, mirrors and prisms on a rail, with focal points marked and optional
ray lines drawn over the waves, so ray optics and wave optics can be compared
directly.

- Reuses the refractive and reflective obstacles and the laser.
- Rays could be traced geometrically from the obstacle shapes, drawn as an
  overlay only (the waves stay the real simulation).

### Sonar and radar (M)

A transmitter and receiver pinging a target: an echo-delay display, range
worked out from the delay, and, with a moving target, the Doppler shift of
the echo.

- Builds directly on the Doppler Zone and the pulse waveform.
- Range readout: time from pulse to echo × wave speed ÷ 2.
- A moving target needs [Moving obstacles](#moving-obstacles).

### Challenge mode (M)

Puzzles with a goal and limited parts, such as "get at least this amplitude
to R1 using only two mirrors". Suits classrooms.

- A puzzle is a preset plus a goal (a receiver condition) and a parts budget.
- Needs a goal check (from the recorder) and a locked set of tools.

## Sources

### Chirp (S)

A frequency sweep from one frequency to another over a set time, as used in
radar and by bats.

- A new waveform option in `RT.signal`: the phase is the integral of the
  instantaneous frequency.
- Line sources and lasers use a quarter-wave spacing per frequency, so a chirp
  on those needs care (or is offered on point-like sources first).

### Ring and arc sources (M)

A ring of emitters that converges to a focus, or an arc or circular array that
can be steered, the circular cousin of the linear array.

- Element placement like the linear array, on a circle or arc; focusing and
  steering by per-element delays (the laser's focusing code is a model).

### Custom waveforms (M)

Square, sawtooth, a waveform drawn by hand, or one loaded from a file.

- Square and sawtooth: new options in `RT.signal` (band-limited, so the grid
  is not driven above its sharp range).
- Drawn or loaded waveforms: a sample table played back with interpolation.

### Linked receiver and source (M)

A receiver whose signal drives a source somewhere else, to build repeaters,
feedback loops or simple active noise cancellation.

- The source reads the receiver's latest sample (with gain, delay and
  inversion) instead of `RT.signal`.
- Feedback loops can grow without limit: needs a gain limit or saturation.

## Receivers and analysis

### Measured frequency readout (S)

A live "measured frequency" number for each receiver, so a Doppler shift is
visible at a glance. (A full spectrum view was turned down earlier, see
[abandoned_ideas.md](abandoned_ideas.md); this is a single number.)

- Zero-crossing frequency over the last few periods, from the recorder, as the
  test harnesses already do.

### Intensity map (M)

The time-averaged energy across the whole tank, as an alternative display:
interference fringes, beams and shadow zones become sharp, still images.

- Accumulate a running mean of p² per cell in the solver (or every few steps),
  reset with the waves.
- A display mode in the 2D view (and optionally as the 3D height).

### Line probe (S–M)

Draw a line and see a snapshot of the wave along it, updated live, like a
side view of the water.

- Sample the field along the line with `sim.sample`; draw it in the waveform
  panel or in a small overlay.

### Export (S–M)

Waveforms as CSV, and the 2D view as PNG, an animated GIF or a video.

- CSV and PNG are simple (recorder buffers; `canvas.toBlob`).
- Video can use the browser's `MediaRecorder` on the canvas stream; GIF needs
  an encoder, which conflicts with "no dependencies" unless written in-house.

## Obstacles and media

### Moving obstacles (M)

Let a Doppler Zone path carry a wall, block or mirror: moving mirrors (a
double Doppler shift on reflection), a radar target, a piston.

- The path already gives a position and tangent per step.
- The obstacle must be re-rasterised as it moves. Rasterising only the cells
  it leaves and enters keeps the cost down; a hard wall that jumps a cell per
  step may need smoothing to avoid clicks in the waves.

### Gradient medium (M)

A region whose refractive index changes smoothly from one side to the other:
mirages, wave guides, and flat lenses (graded index).

- A new obstacle material with a start and end index; the rasteriser writes
  a smoothly varying `c2` instead of a single value.

### Partially reflective walls (S–M)

A reflectivity slider (0–100%) instead of the choice between fully reflective
and fully absorbing.

- Could blend the matched absorber's damping, or combine a thin reflective
  layer with absorption; needs measuring to make the slider honest
  (reflected amplitude vs. setting).

### Freehand obstacles (M)

Draw walls with the pen and free-draw tools, as the Doppler Zone draws paths.

- Reuse the path drawing code and the dense polyline; rasterise the polyline
  with a thickness, like the line obstacle.

### Depth map (L)

Paint shallow and deep regions. In real water the wave speed depends on depth,
so waves slow and bend over shallows: shoaling, beaches, refraction round an
island.

- A painted speed map feeding the existing per-cell `c2`.
- Needs a paint tool and a way to save the map with the scene.

## Doppler Zone

### Several carriers per path (S–M)

Several sources or receivers spaced along one path: convoys, trains, a ring of
sources going round.

- The mover state becomes a list of offsets along the path; each carrier gets
  its own element and waveform lane.

### Timeline and keyframes (L)

Start and stop times for paths and sources, so a scene can be choreographed:
"the source starts moving at 2 s, the receiver at 3 s".

- Per-object start and stop times first (M); a full keyframe editor later.

### Audible Doppler (M)

Play a receiver's signal through the speakers, pitched up into the hearing
range, so you can hear the Doppler shift as a source passes.

- The Web Audio API, fed from the recorder; a fixed pitch-up factor (for
  example ×20 turns 15 Hz into 300 Hz).
- Must start from a user click (browser autoplay rules), and keep up when the
  simulation runs slower than real time (follow simulated time, not the
  clock).

## Simulation

### Fine grid mode (L)

A 0.5 mm grid for sharp high-frequency waves without raising the wave speed.

- Costs about 8× per simulated second (4× the cells, 2× the steps), so an
  option rather than the default. Everything that assumes 1 mm cells (sizes,
  rasterising, sampling) needs a scale factor.

## Parked

Ideas the owner has deliberately put off.

### Engine and interface split, hosting, accounts

Splitting the code into an engine and a frontend, a server, user accounts and
hosting. Parked until the simulator meets the owner's full vision; worth
revisiting if it is ever hosted commercially.
