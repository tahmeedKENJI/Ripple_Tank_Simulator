# js/render/beam.js

[← Overview](../../README.md)

## Purpose

The beam pattern viewport: a polar plot of the far-field pattern that
[farfield.js](../core/farfield.js.md) computes. Created by `app.addViewport('beam')`
inside an extra viewport.

## Exports

`RT.BeamView`, a class.

## `BeamView`

### Properties

| Name | Meaning |
|---|---|
| `canvas`, `ctx` | The viewport's canvas and its 2D context. |
| `app` | The application. |
| `scale` | `'db'` (rings every 10 dB down to −40 dB) or `'linear'`. |
| `cssW`, `cssH`, `dpr` | Size and pixel ratio, set by `resize()`. |

### Methods

| Method | What it does |
|---|---|
| `resize()` | Matches the canvas to its parent (`.vp-body`). |
| `radius(v)` | Plot radius (0–1) of a linear magnitude in the current scale. |
| `draw()` | Background, rings and spokes every 30°, angle labels, ring labels along the −60° spoke; then, when there is a pattern, the filled curve, a dashed line to the peak, and a readout line (frequency, peak direction, −3 dB width, "settling…" while `farfield.settled()` is false). A second line, always shown, says where the numbers come from ("From the field on the dotted line in the tank · 0° = right, clockwise"); the plot starts 42 px down to leave room for both. Without absorbing edges, sources (a path carrying a source counts) or data the first line shows a message instead. |
| `text(s, x, y, color, alpha, align)` | Haloed label, like the 2D view's. |

The plot uses tank directions: 0° to the right, 90° down, −90° up, matching
the Rotation setting and the overlay on the tank
([render2d.js](render2d.js.md) `drawBeamOverlay`).

## Where the data comes from

The view never touches the simulation. It reads `app.beamPattern` (updated
about three times a second by `app.frame`), `app.farfield.freq` and
`settled()`, and `app.sim.edges`.
