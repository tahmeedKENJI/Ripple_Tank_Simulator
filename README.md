# Ripple Tank Simulator

A browser-based ripple tank: place wave sources, receivers and obstacles in a
2D tank and watch the waves spread, reflect, refract and interfere, in a top
view or in 3D.

## Features

- Sources: point, line (plane wave), linear array, parabolic reflector, laser
- Receivers and receiver arrays, with live waveform display
- Obstacles (reflective, absorbing or refractive) in several shapes
- Multiple frequencies per source (FDM)
- Absorbing (PML) or reflective tank edges
- 2D and 3D views, gridlines and snapping
- Box select, lasso select and a delete tool
- The **Doppler Zone**: draw paths (line, circle, pen, freehand) and send
  point sources and receivers along them at constant speed or with
  acceleration
- Five themes: Midnight, White & Red, Black & White, High contrast, and a
  Custom theme with your own colours

## Running

Plain HTML, CSS and JavaScript with no build step: open `index.html` in a
browser.

## Documentation

- [User manual](docs/USER_MANUAL.md): everything the simulator can do.
- [Contributor instructions](docs/instructions.md): who may change what, and
  the issue → branch → pull request process.
- [Instructions for Claude](docs/CLAUDE.md).
- [Developer docs](docs/dev_docs.md): development process, with design
  philosophy, design process, code explanations and update notes in
  [docs/DevDocs](docs/DevDocs).
