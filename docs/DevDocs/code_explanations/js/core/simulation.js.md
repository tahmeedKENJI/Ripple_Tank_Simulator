# js/core/simulation.js

[← Overview](../../README.md)

## Purpose

The wave solver. It owns the field arrays (surface height and velocities), the
per-cell media (walls, wave speed, damping), the absorbing edge, and the list
of driven cells (emitters), and advances everything one time step at a time.
It knows nothing about objects or drawing: [objects.js](../model/objects.js.md)
fills its media and emitters, and the renderers read its fields.

## Exports

`RT.Simulation`, a class.

## The equations

The 2D wave equation in first-order (height / velocity) form:

```
p_t = −κ ∇·v − σ p        κ = (c·dt/dx)² per cell
v_t = −∇p     − σ v
```

On a staggered grid:

| Field | Lives at | Array |
|---|---|---|
| `p` (surface height, drawn and probed) | cell centre (x, y) | `p` |
| `vx` | face between x and x+1 | `vx` |
| `vy` | face between y and y+1 | `vy` |

In open water (σ = 0), eliminating `v` gives exactly the textbook 5-point
leapfrog scheme `p_next − 2p + p_prev = κ ∇²p`. So wave speed, refraction and
source strength are the same as the classic scheme; the first-order form only
exists to support the perfectly matched layer.

## Properties

### Fields (`Float32Array`, length W × H, index `y × W + x`)

| Name | Meaning |
|---|---|
| `p` | Surface height. Also available as the getter `u`. |
| `vx`, `vy` | Face velocities. |
| `px`, `py` | Split parts of `p` inside the PML (`p = px + py` there). |

### Media (length W × H)

| Name | Type | Meaning |
|---|---|---|
| `c2` | Float32 | κ. `C2` in open water, `C2 / n²` in refractive cells. |
| `wall` | Uint8 | 1 in reflective cells; `p` is held at 0 there. |
| `opaque` | Float32 | Damping rate of absorbing obstacles, blurred into a ramp. |
| `absorb` | Float32 | Extra damping on `p` and `v`, not blurred: the absorbing inside of partly reflective solids, and moving opaque obstacles (each with its own ramp). |
| `pdamp` | Float32 | Damping on `p` only: the sheet of a partly reflective wall, or the skin of a partly reflective solid. |
| `mat` | Uint8 | Material id for drawing: 0 water, 1 reflective, 2 opaque, 3 refractive, 4 partly reflective. |
| `scratch` | Float32 | Work buffer for the blur. |
| `base` | object or null | Copies of the static media, taken the first time `applyDynamic` runs after a rasterise. |
| `dynCells` | array | Cells currently stamped by moving obstacles. |
| `dynMark` | Uint8 | Work array for de-duplicating changed cells. |

### PML profiles

| Name | Length | Meaning |
|---|---|---|
| `sx`, `sxF` | W | Damping along x at cell centres / at x-faces. |
| `sy`, `syF` | H | Damping along y at cell centres / at y-faces. |
| `inPml` | W × H | 1 for cells inside the layer. |

### Update coefficients (length W × H)

`pa`/`pb` (unsplit `p`), `pxa`/`pxb`, `pya`/`pyb` (split parts), `vxa`/`vxb`,
`vya`/`vyb` (velocities). See *Damping* below.

### Other state

| Name | Meaning |
|---|---|
| `W`, `H` | Grid size. |
| `edges` | `'absorb'` (PML) or `'reflect'` (hard tank walls). Set by `app.js`; takes effect at the next `finalizeMedium()`. |
| `steps` | Steps since the last `clearField()`. `time` getter = `steps × DT`. |
| `elements` | Emitters, built by `objects.buildElements()`: `{ cells, w, src, delay, gain, tone?, acc }`. |
| `mediumVersion` | Incremented by every `finalizeMedium()` and `applyDynamic()`; the 3D view uses it to know when to re-upload materials. |

## Methods

### `constructor(W, H)`

Sets `edges = 'absorb'`, `steps = 0`, then `alloc(W, H)`.

### `alloc(W, H)`

Allocates every array for the size, sets open-water media
(`resetMedium()`) and computes coefficients (`finalizeMedium()`). Fields
start at rest; `elements` becomes empty.

### `resize(W, H)`

Changes the size, anchored at the top-left corner. Copies `p`, `vx` and `vy`
in the overlapping region; seeds `px = py = p/2` in cells of the new PML.
Obstacles and emitters must be rebuilt afterwards (the app marks them dirty).

### `buildPml()`

Fills the damping profiles for `edges === 'absorb'` (all zero otherwise):

```
L = SPONGE, m = PML_POWER, c = √C2
σmax = −(m + 1) · c · ln(PML_R) / (2L)
σ(depth) = σmax · (depth / L)^m        for depth in (0, L]
```

`depth` is how far a point lies inside the layer from its inner edge, on each
axis separately. Face profiles (`sxF`, `syF`) are sampled half a cell over.

### `resetMedium()`

Back to open water: `c2 = C2`, `wall = mat = opaque = absorb = pdamp = 0`;
forgets `base` and `dynCells`. Called by `objects.rasterize()` before drawing
obstacles in.

### `finalizeMedium()`

Called after rasterising:

1. If any cell is opaque, blur `opaque` with three passes of a separable 3-tap
   box blur, so absorbers have a soft ramp instead of a step (a step would
   reflect).
2. `buildPml()`.
3. `coeffs(i)` for every cell (see *Damping*).
4. `base = null` (moving obstacles take a fresh copy), `mediumVersion++`.

### `coeffs(i)`

Recomputes the coefficients of cell `i`'s `p` and of the faces to its right
and below (its `vx`, `vy`) from the media arrays. Used for the whole grid by
`finalizeMedium()` and for single cells by `applyDynamic()`.

### `applyDynamic(st)`

Stamps moving obstacles on top of the static media. `st` is
`{ cells, mat, c2, absorb, pdamp }` (parallel arrays for every moving obstacle
at its current position, from `paths.stampObstacles`), or null when there are
none.

1. If needed, copy the static media into `base`.
2. Give every cell stamped last time its static values back.
3. Write the new cells' values; a cell that becomes a wall has `p`, `px`,
   `py` set to 0.
4. For every changed cell, recompute `coeffs` for it and for its left and
   upper neighbours (their faces touch it).
5. Remember the cells in `dynCells`; `mediumVersion++`.

The cost is proportional to the obstacles' area, not the tank's.

### `clearField()`

Zeroes `p`, `vx`, `vy`, `px`, `py`, every emitter's accumulator `acc`, and
`steps`.

### `step()`

One time step:

1. **Velocities.** For every face,
   `vx = vxa·vx − vxb·(p[x+1] − p[x])`, and likewise `vy`.
2. **Heights.** For every interior cell (the outer ring stays 0):
   - wall cell: `p = 0`;
   - inside the PML: `px = pxa·px − pxb·∂vx`, `py = pya·py − pyb·∂vy`,
     `p = px + py`;
   - elsewhere: `p = pa·p − pb·(∂vx + ∂vy)`.
3. **Sources.** With `t = (steps + 1) × DT`, for each element:
   `acc += RT.signal(src, t − delay, tone) × gain`, then
   `p[cell] += acc × w[cell]` for each of its cells (skipping walls; inside the
   PML half of it also goes to each of `px` and `py`).
4. `steps++`.

### `sample(x, y)`

Bilinear interpolation of `p` at a fractional position, clamped to the grid.
Receivers and the 3D posts use it.

## Damping

Every damped update is semi-implicit. A field damped at rate σ is updated as

```
f_next = a·f − b·(difference)     a = (1 − σ/2) / (1 + σ/2),  b = 1 / (1 + σ/2)
```

which is stable for any σ ≥ 0. With σ = 0, `a = b = 1` and the update is the
plain leapfrog step. `pb`, `pxb` and `pyb` also include the cell's κ.

| Coefficient | σ used |
|---|---|
| `pa`, `pb` | the cell's `opaque + absorb` (0 in walls), plus `pdamp` |
| `pxa`, `pxb` | `sx[x] + opaque + absorb`, plus `pdamp` |
| `pya`, `pyb` | `sy[y] + opaque + absorb`, plus `pdamp` |
| `vxa`, `vxb` | `sxF[x]` + `opaque + absorb` averaged onto the face |
| `vya`, `vyb` | `syF[y]` + `opaque + absorb` averaged onto the face |

Where a cell has `pdamp`, its `p` coefficients are integrated exactly instead:
`a = exp(−σ)`, `b = (1 − exp(−σ)) / σ`. The semi-implicit `a` turns negative
for σ > 2, which a strong partly reflective sheet needs; the exact form stays
between 0 and 1 and tends to the `p = 0` wall as σ grows.

### Why p-only damping makes a partly reflective sheet

Damping `p` alone, in a layer much thinner than a wavelength, acts like a
resistance connected across the water (a shunt). A shunt reflects the same
fraction at every frequency: with total damping *s* summed across the layer
and Courant number 0.5, the reflected amplitude is *s* / (1 + *s*) and the
rest passes through. That is why a one-cell sheet with
`pdamp = R / (1 − R)` reflects a fraction R (measured within 1%, see the
design process). Damping `p` over a thick region would instead reflect a
frequency-dependent amount, which is what made the old p-only opaque
obstacles half mirrors (below).

### Why the PML works

Each split part of `p` is driven only by the velocity gradient along its own
axis and damped only along that axis. A wave crossing the x-layer is
attenuated without any change in impedance along its direction of travel, so in
the continuum nothing reflects at any angle or frequency. On the grid the
measured echo is about 0.001% of a perfect mirror's. A plain damping sponge,
by contrast, reflected 6–48%.

### Why opaque obstacles use the same σ on p and v

Damping both equally keeps the material's impedance equal to open water's, so
a wave enters instead of reflecting (a matched absorber): about 1–3% reflected,
nothing transmitted through 8 mm. Damping only `p` made opaque obstacles half
mirrors (29–61% reflected).

### Why sources use a running sum

The physical forcing is on `p_tt` (the second-order equation). In the
first-order scheme that forcing enters `p` as its running sum, which is what
`acc` holds. This kept the source calibration identical to the earlier
second-order solver.

## Performance

Cost is linear in W × H: about 1.1 ms per step at 400 × 250 and 9 ms at
1000 × 800 on a typical laptop CPU. Emitters add little (the laser's per-row
emitters cost under 0.3 ms per step in extreme settings). The loops avoid
allocation and branch only on `wall` and `inPml`.

## Pitfalls

- Changing `edges` does nothing until `finalizeMedium()` runs (the app sets
  `mediumDirty`).
- After `resize()`, rasterise and rebuild emitters before stepping.
- Keep κ ≤ 0.5 everywhere, or the solver blows up.
- New media effects that only damp `p` will reflect; damp `v` to match
  (unless reflection is the point, as for partly reflective sheets).
- Anything that changes the media between rasterises must go through
  `applyDynamic` (or a full `rasterize`), so the coefficients follow.
