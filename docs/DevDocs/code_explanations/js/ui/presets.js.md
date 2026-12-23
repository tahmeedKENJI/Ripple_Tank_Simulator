# js/ui/presets.js

[← Overview](../../README.md)

## Purpose

Ready-made tank layouts for the **Load preset…** menu. Each preset is a small
recipe that returns fresh object records.

## Exports

`RT.presets`: `{ key: { label, tank?, build(W, H) } }`.

| Field | Meaning |
|---|---|
| `label` | Text in the menu. |
| `tank` | Optional `[W, H]` in mm; the app resizes the tank to it first. Without it the size is kept. |
| `build(W, H)` | Returns an array of new records (made with `RT.objects.create`), laid out for the tank size. |
| `ws` | Optional workspace: `'doppler'` or `'farfield'` lists the preset in that workspace's menu; default `'tank'` (Stationary). |

`app.loadPreset(key)` clears the active workspace's tank (resetting the name
counters), resizes, adds the records, deselects and resets the waves.
`app.workspacePresets()` lists the active workspace's presets, in object-key
order, for **File › Load preset**.

## The presets

| Key | Label | Tank | Contents |
|---|---|---|---|
| `double-slit` | Double slit | 400 × 250 | Full-span line source (20 Hz); three wall segments leaving two 10 mm slits 40 mm apart; R1; a 32-element receiver array in image mode across the fringes. |
| `two-sources` | Two-source interference | 400 × 250 | Two 15 Hz point sources 40 mm apart; two receivers. |
| `plane-refraction` | Plane-wave refraction (Snell) | 520 × 320 | Full-span line source (15 Hz); a refractive box (*n* = 1.6) tilted 25°; receivers before and inside. |
| `headlight` | Parabolic headlight | 400 × 250 | Headlight (20 Hz, f = 10, aperture 90); receivers on and off axis. |
| `laser` | Laser through a glass block | 520 × 320 | Laser (30 Hz, 50 mm) tilted −25°; refractive slab (*n* = 1.5); R1; a 24-element image-mode receiver array across the exit beam. |
| `lens` | Lens focusing | 400 × 250 | Full-span line source (20 Hz); refractive lens (aperture 150, thickness 44, *n* = 1.5); receivers at and beside the focus. |
| `mirror` | Parabolic mirror | 400 × 250 | 190 mm line source (20 Hz); reflective parabola (f = 40) facing it; receivers at the focus and nearer. |
| `phased-array` | Phased array (steered) | 400 × 250 | 13-element array steered 25°; R1; a 12-element stacked receiver array. |
| `sandbox` | Obstacle sandbox | 400 × 250 | Point source (18 Hz); opaque box, reflective circle, refractive box (*n* = 1.8, 20°); two receivers. |
| `fdm` | Multi-tone (FDM) | 400 × 250 | Full-span line source with tones 12, 20 and 30 Hz; a double slit; R1; a 24-element image-mode receiver array. |
| `empty` | Empty tank (keep size) | kept | Nothing. |

Doppler Zone presets (`ws: 'doppler'`). Their speeds are written as Mach
numbers through the helper `M(mach)` = `round(mach × C_CELLS)`, so they keep
their meaning at any wave speed; the table gives the values at the default
300 mm/s. The accelerating preset scales its acceleration with the wave speed
squared (capped at 1000 mm/s²), so it reaches the same Mach number at the same
point on its path.

| Key | Label | Tank | Contents |
|---|---|---|---|
| `doppler-pass` | Passing source | 600 × 320 | 400 mm line path carrying a 20 Hz source at 120 mm/s (Mach 0.4), sweeping; receivers on the line ahead (R1) and behind (R2). |
| `doppler-mach` | Supersonic source (Mach cone) | 700 × 320 | 560 mm line path, 15 Hz source at 450 mm/s (Mach 1.5); one receiver off the path. |
| `doppler-circle` | Circling source | 600 × 360 | Circle path (r = 80) carrying a 15 Hz source at 150 mm/s; a receiver outside. |
| `doppler-observer` | Moving receiver | 600 × 320 | Stationary 20 Hz point source; a receiver oscillating along a 300 mm line at 150 mm/s. |
| `doppler-accel` | Accelerating source | 600 × 320 | 440 mm line path; 18 Hz source starting at 20 mm/s, accelerating at 150 mm/s². |
| `doppler-slit` | Moving source behind a slit | 600 × 320 | A reflective wall at x = 300 (two line segments) with a 16 mm slit at mid-height; a 220 mm vertical path at x = 150 carrying a 15 Hz source at Mach 0.4, oscillating; R1 at x = 530 beyond the wall. |
| `doppler-mirror` | Moving mirror | 600 × 320 | A still 15 Hz point source at x = 70; a 240 mm path carrying a reflective line (220 × 4 mm, across the path) at Mach 0.2, oscillating; R1 near the source. |
| `doppler-empty` | Empty tank (keep size) | kept | Nothing. |

Far-field presets (`ws: 'farfield'`). They give wavelengths, not
frequencies: `F(λ)` is the frequency (to 0.5 Hz) of a λ mm wave at the
current wave speed, and `LAM` = 12 mm. Helpers: `lineArray(cx, cy, N, d,
opts)` makes N sources on a vertical straight curve centred on (cx, cy),
spacing d; `ringRx(cx, cy, r, N = 36)` a ring of receivers (circle curve, pivot
at its start on the right) in image mode.

| Key | Label | Tank | Contents |
|---|---|---|---|
| `ff-array` | Phased array (8 sources, λ/2 apart) | 900 × 700 | `lineArray(450, 350, 8, 6)`; a ring of 36 receivers, r = 300. |
| `ff-steer` | Phased array steered to 30° | 900 × 700 | The same, phasing `steer`, 30°. |
| `ff-two` | Two sources 2λ apart (grating lobes) | 900 × 700 | `lineArray(450, 350, 2, 24)`; the ring. |
| `ff-ring` | Ring of 16 sources, steered to 0° | 900 × 700 | A circle curve array, r = 24 mm, 16 sources, steered to 0°. |
| `ff-dish` | Parabolic dish (4λ aperture) | 900 × 700 | Headlight (focal 14, aperture 48) at (330, 350); a ring, r = 290. |
| `ff-chirp` | Chirped array (12 → 8 mm) | 900 × 700 | The 8-source array with a chirp from F(12) to F(8) over 0.5 s, repeating every 0.8 s; the ring. |
| `ff-multipath` | Multipath: array above a partly reflective wall | 900 × 700 | The array 60 mm above centre; a 700 mm partly reflective line (50%) 60 mm below; a ring, r = 220, around the array. |
| `ff-empty` | Empty tank (keep size) | kept | Nothing. |

The helper `C(...)` is shorthand for `RT.objects.create`. Options such as
`angleDeg`, `material`, `tones` and type parameters are passed straight
through.

## Adding a preset

1. Add an entry; give it a `tank` size if the layout depends on it.
2. Lay objects out relative to `W` and `H` where it makes sense.
3. Check it in the themes and let it run long enough to see the effect (in
   the far-field workspace, until the beam pattern has settled).
4. List it in the user manual.
