# Design philosophy

The principles the simulator is built on. When a choice is unclear, these
decide it.

## 1. The physics comes first, and it is measured

The simulator is only useful if what it shows is what water waves do. So:

- **One equation, many effects.** Reflection, refraction, diffraction and
  interference all come from solving the 2D wave equation. Nothing is faked
  with special-case drawing.
- **Claims carry numbers.** "The edges absorb" is not enough; "the edge echo is
  about 0.001% of a mirror's at 6–30 Hz" is. Every physics change is measured
  against theory or a reference run, and the numbers go into the docs.
- **Fix causes, not symptoms.** When long-running waves looked distorted, the
  fix was not to fade them out but to find that the absorbing edge was
  reflecting 6–48%, and replace it with a perfectly matched layer.
- **Say what is not modelled.** Numerical dispersion, the spreading of a
  small-scale laser beam, the backward radiation of an unbaffled array: these
  are written down, with numbers, rather than hidden.
- **Physical analogues.** New elements copy how a real tank would build them:
  a one-sided line source is two strips a quarter wavelength apart, a headlight
  is a source at the focus of a reflector, a laser is a Gaussian aperture.

## 2. Nothing to install

- Plain HTML, CSS and JavaScript. No framework, no bundler, no package manager,
  no build step.
- It runs from `file://` as well as from any static server. That is why the
  scripts are plain files sharing one `RT` namespace instead of ES modules.
- Fonts and assets are bundled locally, so it works offline.

A new dependency has to be worth more than this simplicity, and needs the
owner's agreement.

## 3. Direct manipulation

- You build an experiment by placing things in the tank and dragging them, not
  by filling in forms. Handles resize and rotate in place.
- Everything an object has can still be set exactly, with a slider and a number
  box side by side.
- The simulation keeps running while you edit, so you see the effect of a
  change immediately.
- Sensible defaults everywhere: a new object works the moment it is placed.

## 4. An interface people can read

- Text contrast and size are requirements, not taste: in the White & Red theme
  every text element is at least 4.5:1 and 12 px, checked by an audit.
- Feedback that the light theme felt machine-made led to fewer decorations, not
  more: no tracked capitals, no ornamental rules, one accent colour, a
  characterful but plain typeface, sentence case.
- Colour carries meaning consistently: each source and receiver keeps its
  colour across the 2D view, the 3D view and its waveform lane.
- Faint waves stay visible: the display compresses amplitudes (with `tanh` and
  the Gain control) instead of clipping them.

## 5. One source of truth per thing

- An object is a plain record. Its shape, emitters, handles, hit test and
  inspector fields are all derived from that record by functions in
  `objects.js`.
- The Properties panel is generated from a schema, so a new setting needs one
  schema line rather than hand-written form code.
- The saved page state is the same records, serialised.

## 6. Predictable performance

- The solver's cost is linear in tank area and fixed per step; playback speed
  is tied to real time, not to the display's refresh rate.
- When the machine cannot keep up, the simulation slows down rather than
  freezing (steps per frame are capped).
- New features should cost little per step; the laser's per-row emitters were
  measured at well under 1 ms per step even in extreme settings.

## 7. Small, documented steps

- Each change is small enough to verify fully before it is pushed.
- The user manual describes everything a user can do; the developer docs
  explain why the code is the way it is. Both are updated with the change, not
  afterwards.
