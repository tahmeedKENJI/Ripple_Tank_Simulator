# js/core/farfield.js

[← Overview](../../README.md)

## Purpose

Works out the far-field beam pattern of whatever is in the tank, from the
simulation itself. The far field of a source of width *D* starts about
2 *D*² / λ away, usually outside the tank, so it cannot simply be measured.
Instead this file uses a near-to-far-field transform: every outgoing wave
crosses a closed contour around the sources, and the field on the contour
determines the field everywhere outside it.

It knows nothing about objects or the interface: the app feeds it the
simulation after every step and asks it for a pattern a few times a second.

## Exports

| Name | Meaning |
|---|---|
| `RT.FarField` | Class: accumulates the contour phasors and computes patterns. |
| `RT.farfieldLobe(pat)` | Main-lobe summary of a pattern: `{ peak, width }` in degrees. |

## The method

1. **Contour.** A rectangle 4 cells inside the absorbing layer
   (`SPONGE + 4` from each edge), sampled at every cell along each side in
   turn (top, right, bottom, left), with the outward normal of its side. For
   each point it also keeps the cells just outside and inside, for the normal
   derivative.
2. **Phasor.** After every step, for each of those cells,
   `U += a · (2 p e^(iωt) − U)` with `a = max(1 / count, f·DT / AVG_PERIODS)`:
   an exact running mean at first, then a leaky average over about
   `AVG_PERIODS` (6) periods, so the phasor follows changes. With the
   time convention `p = Re(U e^(−iωt))`, `U` is the complex amplitude at the
   chosen frequency.
3. **Transform.** For each direction r̂ = (cos θ, sin θ),

   ```
   F(θ) = Σ over the contour of [ −i k (r̂·n) U − ∂U/∂n ] e^(−i k r̂·r′) Δl
   ```

   (the far-field form of the Kirchhoff–Helmholtz integral, with
   k = 2π f / C_CELLS per cell). Only |F| is returned, normalised to a peak
   of 1. For long waves the contour is sampled every ⌊λ/6⌋ cells, which
   stays well within the sampling limit and keeps a 360-direction pattern to
   a few milliseconds.

Angles follow the tank: 0 = +x (right), positive turns clockwise on screen
(y points down), as for the Rotation setting.

## `FarField`

### Properties

| Name | Meaning |
|---|---|
| `freq` | The analysed frequency (Hz). |
| `key` | `"WxH:edges"` of the tank the contour was built for; a mismatch rebuilds it. |
| `valid` | False when the edges reflect (nothing leaves the tank) or the tank is too small for the contour. |
| `M` | Number of contour points. |
| `cells` | `Int32Array(3M)`: each point's cell, outer neighbour, inner neighbour. |
| `geo` | `Float32Array(4M)`: normal (nx, ny) and position relative to the tank centre. |
| `re`, `im` | Running phasors for the 3M cells. |
| `count` | Steps averaged since the last reset. |

### Methods

| Method | What it does |
|---|---|
| `setup(sim)` | Builds the contour for the tank's size and edge mode; resets the averages. |
| `reset()` | Zeroes the averages (the app calls it whenever the scene changes). |
| `setFreq(f)` | Changes the frequency; resets if it changed. |
| `accumulate(sim)` | Adds the current field (call after each `sim.step()`). Rebuilds the contour if the tank changed. |
| `periods` (getter) | Periods averaged so far. |
| `settled(sim)` | True once the average has run for the time a wave takes to cross the tank diagonal plus 4 periods. |
| `pattern(n = 360)` | Linear magnitudes for n equally spaced directions, normalised to 1; null if not valid or nothing collected yet. |

## `farfieldLobe(pat)`

Finds the strongest direction and walks out from it on both sides to where
the magnitude falls below 1/√2 (−3 dB), interpolating between samples.
Returns the peak direction (−180° to 180°) and the full −3 dB width.

## Accuracy

Checked in Node against known patterns (see the design process):

| Case | Result | Theory |
|---|---|---|
| Point source | round within 0.7 dB | round |
| 8 sources λ/2 apart, broadside | −3 dB width 12.4° | 12.7° |
| Same, steered to −45° | peak −44°, width 17.9° | −45°, 17.9° |
| Live in the app, steered to −30° | peak −29°, width 14.7° | −30°, 14.7° |

## Pitfalls

- The contour must not cross sources or obstacles. It sits 4 cells inside
  the absorbing layer, where nothing is normally placed.
- Sample the contour side by side: interleaving the sides and then taking
  every few points once dropped two whole sides and broke the pattern.
- The pattern is only meaningful in steady state; transients (pulses, the
  first crossing) give odd shapes. `settled()` tells the views when to say
  so.
