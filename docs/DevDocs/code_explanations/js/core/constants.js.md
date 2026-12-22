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
| `RT.setWaveSpeed(c)` | function | Sets the open-water wave speed (mm/s, rounded and clamped to `C_MIN`–`C_MAX`; a non-number gives `C_DEFAULT`): writes `C_CELLS = c`, `DT = 0.5 / c` and `HISTORY = round(4096 × c / 300)`. Returns the value used. Callers must rebuild source elements and restart the waves (`app.setWaveSpeed` does). |

## Constants

| Constant | Value | Meaning | Used by |
|---|---|---|---|
| `W`, `H` | 400, 250 | Default tank size in cells (mm). | `app.js` (initial simulation), `objects.js` (initial tank) |
| `TANK_MIN` | [120, 80] | Smallest tank (width, height). | `app.resizeTank`, tank inputs and grips |
| `TANK_MAX` | [1000, 800] | Largest tank. Cost grows with area. | same |
| `DX_MM` | 1 | Cell size in mm (readouts only). | — |
| `C_CELLS` | 300 | Open-water wave speed, cells per second (0.3 m/s). Changed at run time by `RT.setWaveSpeed`. | emitter delays, line-source gain, wavelength readouts, Mach readouts, path speed limit |
| `DT` | 1/600 | Seconds per solver step; always `0.5 / C_CELLS`. | solver time, loop, scope, path motion |
| `C_DEFAULT` | 300 | Default wave speed, mm/s. | `RT.setWaveSpeed`, `app.js` |
| `C_MIN`, `C_MAX` | 50, 1000 | Wave speed range, mm/s. | `RT.setWaveSpeed`, the wave speed controls |
| `FREQ_MAX` | 100 | Highest source frequency, Hz. | `objects.schema`, the tones editor |
| `MIN_CELLS_PER_WAVE` | 6 | Below this many cells per wavelength the inspector warns; also sets the "stays sharp up to" readout. | `inspector.js`, `app.showWaveSpeed` |
| `C2` | 0.25 | κ = (c·dt/dx)² in open water, i.e. Courant number 0.5 squared. | solver, rasteriser |
| `SPONGE` | 30 | Thickness in cells of the absorbing edge layer (the PML). | `simulation.buildPml`, 2D view outline |
| `PML_R` | 1e-5 | Design reflection of the PML; sets its peak damping. | `simulation.buildPml` |
| `PML_POWER` | 3 | Exponent of the PML damping profile. | `simulation.buildPml` |
| `OPAQUE_DAMP` | 0.6 | Damping per step inside opaque obstacles, before blurring. | `objects.rasterize` |
| `HISTORY` | 4096 | Waveform samples kept per channel (6.8 s); scaled with the wave speed so it always covers 6.8 s. | `scope.js` |
| `N_MIN`, `N_MAX` | 0.75, 3 | Refractive index range (stability and resolution). | `objects.js` |
| `SPEED_MIN`, `SPEED_MAX` | 0.01, 1 | Playback speed range, fraction of real time. | `app.js` |
| `MAX_STEPS_PER_FRAME` | 20 | Cap on solver steps per frame. | `app.frame` |
| `STEP_BUTTON_STEPS` | 10 | Steps per press of Step. | `app.bindToolbar` |

## Relationships between constants

- `C2 = (C_CELLS × DT / DX)² = 0.5² = 0.25` at every wave speed, because
  `RT.setWaveSpeed` keeps `DT = 0.5 / C_CELLS`. The solver works in cells and
  steps only, so the wave speed changes nothing inside it: it only changes how
  many seconds a step stands for. That is why a scene at 600 mm/s and 30 Hz is
  step-for-step identical to one at 300 mm/s and 15 Hz. The 2D stability limit
  is `C2 ≤ 0.5` (Courant 1/√2), and refractive media only lower it.
- Inside a medium of index *n*, κ is `C2 / n²`. `N_MIN = 0.75` gives
  κ = 0.44, still below 0.5. Lowering `N_MIN` further would make the solver
  unstable.
- `HISTORY × DT` must exceed the longest waveform span (6 s): 4096 / 600 =
  6.8 s, kept by scaling `HISTORY` with the speed.
- Wavelength in cells is `C_CELLS / f`. Numerical dispersion along an axis at
  Courant 0.5: about 1% slow at 10 cells, 3.5% at 6 cells, 14% at 4 cells; at
  3 cells (f·DT = 1/6) the wave is at the grid's cut-off along the axes and
  barely propagates. Hence `MIN_CELLS_PER_WAVE = 6` and the advice to raise
  the wave speed for high frequencies.

## Notes

Colours are deliberately not here: they belong to the themes in
[js/ui/themes.js](../ui/themes.js.md).
