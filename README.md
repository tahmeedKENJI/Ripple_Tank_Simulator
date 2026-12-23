# Ripple Tank Simulator

A browser-based ripple tank: place wave sources, receivers and obstacles in a
2D tank and watch the waves spread, reflect, refract and interfere, in a top
view or in 3D.

## Features

- Three workspaces: **Stationary**, **Doppler** and **Far field**
- Sources: point, line (plane wave), linear array, parabolic reflector,
  laser, and point sources spread along any curve you draw (steerable)
- Receivers, receiver arrays and receivers along a curve, with live waveform
  display
- Obstacles (reflective, absorbing, refractive or partly reflective) in
  several shapes, including freehand
- Waveforms: continuous, pulses and chirps; frequencies from 3 to 100 Hz,
  with multiple frequencies per source (FDM)
- Adjustable wave speed (50–1000 mm/s)
- Absorbing (PML) or reflective tank edges
- The **Doppler** workspace: draw paths (line, circle, pen, freehand) and
  send point sources, receivers or obstacles (moving mirrors) along them at
  constant speed or with acceleration
- The **Far field** workspace: live far-field beam patterns of arrays and
  antennas, computed from the simulation, with the Fraunhofer distance shown
- 2D and 3D views, extra viewports, gridlines and snapping
- Menu bar and icon ribbon; box select, lasso select and a delete tool
- Presets, your own presets (saved in the browser or as files) and restore
  defaults
- Five themes: Midnight, White & Red, Black & White, High contrast, and a
  Custom theme with your own colours

## Running

Plain HTML, CSS and JavaScript with no build step: open `index.html` in a
browser.

## Tests

```bash
node tests/run.js
```

Unit, physics, regression, browser and stress suites; the browser suites
need Playwright. See [tests/README.md](tests/README.md).

## Documentation

- [User manual](docs/USER_MANUAL.md): everything the simulator can do.
- [Contributor instructions](docs/instructions.md): who may change what, and
  the issue → branch → pull request process.
- [Instructions for Claude](docs/CLAUDE.md).
- [Brainstorming](docs/brainstorming.md): ideas not built yet;
  [abandoned ideas](docs/abandoned_ideas.md): ideas dropped, and why.
- [Developer docs](docs/dev_docs.md): development process, with design
  philosophy, design process, code explanations and update notes in
  [docs/DevDocs](docs/DevDocs).
