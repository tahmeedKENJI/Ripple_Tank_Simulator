# js/core/constants.js

[← Overview](../../README.md)

## Purpose

Creates the global namespace `window.RT` and defines the constants every other
file relies on: grid size limits, wave speed, time step, boundary and absorber
settings, playback limits. Also three tiny helpers. It is loaded first.

## Exports

| Name | Kind | Meaning |
|---|---|---|
| `window.RT` | object | The shared namespace (created if missing). |
| `RT.const` | object | The constants below. |
| `RT.clamp(v, lo, hi)` | function | `v` limited to `[lo, hi]`. |
| `RT.deg(rad)` | function | Radians to degrees. |
| `RT.rad(deg)` | function | Degrees to radians. |

## Constants

| Constant | Value | Meaning | Used by |
|---|---|---|---|
| `W`, `H` | 400, 250 | Default tank size in cells (mm). | `app.js` (initial simulation), `objects.js` (initial tank) |
| `TANK_MIN` | [120, 80] | Smallest tank (width, height). | `app.resizeTank`, tank inputs and grips |
| `TANK_MAX` | [1000, 800] | Largest tank. Cost grows with area. | same |
| `DX_MM` | 1 | Cell size in mm (readouts only). | — |
| `C_CELLS` | 300 | Open-water wave speed, cells per second (0.3 m/s). | emitter delays, wavelength readouts |
| `DT` | 1/600 | Seconds per solver step. | solver time, loop, scope |
| `C2` | 0.25 | κ = (c·dt/dx)² in open water, i.e. Courant number 0.5 squared. | solver, rasteriser |
| `SPONGE` | 30 | Thickness in cells of the absorbing edge layer (the PML). | `simulation.buildPml`, 2D view outline |
| `PML_R` | 1e-5 | Design reflection of the PML; sets its peak damping. | `simulation.buildPml` |
| `PML_POWER` | 3 | Exponent of the PML damping profile. | `simulation.buildPml` |
| `OPAQUE_DAMP` | 0.6 | Damping per step inside opaque obstacles, before blurring. | `objects.rasterize` |
| `HISTORY` | 4096 | Waveform samples kept per channel (6.8 s). | `scope.js` |
| `N_MIN`, `N_MAX` | 0.75, 3 | Refractive index range (stability and resolution). | `objects.js` |
| `SPEED_MIN`, `SPEED_MAX` | 0.01, 1 | Playback speed range, fraction of real time. | `app.js` |
| `MAX_STEPS_PER_FRAME` | 20 | Cap on solver steps per frame. | `app.frame` |
| `STEP_BUTTON_STEPS` | 10 | Steps per press of Step. | `app.bindToolbar` |

## Relationships between constants

- `C2 = (C_CELLS × DT / DX)² = (300 / 600)² = 0.25`. If you change `C_CELLS`
  or `DT`, change `C2` to match; the 2D stability limit is `C2 ≤ 0.5`
  (Courant 1/√2), and refractive media only lower it.
- Inside a medium of index *n*, κ is `C2 / n²`. `N_MIN = 0.75` gives
  κ = 0.44, still below 0.5. Lowering `N_MIN` further would make the solver
  unstable.
- `HISTORY × DT` must exceed the longest waveform span (6 s): 4096 / 600 =
  6.8 s.
- Wavelength in cells is `C_CELLS / f`. Keep it above about 8 cells (40 Hz)
  for acceptable numerical dispersion.

## Notes

Colours are deliberately not here: they belong to the themes in
[js/ui/themes.js](../ui/themes.js.md).
