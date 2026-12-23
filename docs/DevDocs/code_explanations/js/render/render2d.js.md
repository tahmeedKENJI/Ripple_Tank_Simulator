# js/render/render2d.js

[← Overview](../../README.md)

## Purpose

The 2D top view. Each frame it turns the simulation's height field into an
image, then draws gridlines, the tank outline, every object, the selected
object's pivot and handles, the scale bar and the tank-resize grips on top. It
also owns the view transform (fit, zoom, pan) and the conversions between
screen and tank coordinates, which the app's pointer handling uses.

## Exports

| Name | Meaning |
|---|---|
| `RT.Render2D` | The class. `app.js` creates one on `#c2d`, and one per extra 2D viewport. Every instance draws the same app state; each has its own zoom and pan, and its own `hover`. |
| `RT.hexToRgb(hex)` | `'#rrggbb'` → `[r, g, b]` (0–255). Also used by `render3d.js` and `scope.js`. |

## The field image

### Colour lookup table

`buildLut(peak, trough, flat)` (private) fills a 1024-entry `Uint32Array` of
packed RGBA colours. Entry k represents the gained height
`v ∈ [−4, 4]` (`LUT_RANGE`); its colour position is `t = 0.5 + 0.5·tanh(v)`,
and the colour blends trough → flat for `t < 0.5` and flat → peak above. The
`tanh` soft-compresses large values, so faint diffracted waves stay visible
next to a strong source. `setColors()` rebuilds the table.

### `drawField()`

1. `allocGrid()`: make sure the offscreen canvas and its `ImageData` match the
   grid size (one pixel per cell).
2. For each cell: reflective cells (`mat === 1`) get a fixed dark colour;
   others get `lut[height × gain × 1024/8 + 512]`, clamped. Writing through a
   `Uint32Array` view of the image data sets all four channels at once.
3. `putImageData` onto the offscreen canvas.

`draw()` then scales the offscreen canvas onto the visible one with smoothing,
so each cell becomes a smooth patch at any zoom.

## View transform

| Property | Meaning |
|---|---|
| `cssW`, `cssH`, `dpr` | Canvas size in CSS pixels and the device pixel ratio. |
| `fit` | Scale (px per mm) that fits the tank with an 18 px margin. |
| `zoom` | 1 to `MAX_ZOOM` (24), on top of `fit`. |
| `panX`, `panY` | Offset from the centred position, in CSS px. |
| `scale` | `fit × zoom`. |
| `ox`, `oy` | Screen position of the tank's top-left corner. |

| Method | What it does |
|---|---|
| `resize()` | Re-measures the container, sizes the canvas for the device pixel ratio, recomputes `fit`. |
| `updateTransform()` | Recomputes `scale`, clamps the pan so at least 60 px of tank stays on screen, sets `ox`/`oy`, calls `onViewChange(zoom)` (the app updates the zoom label). Zoom 1 resets the pan. |
| `zoomAt(px, py, factor)` | Zooms keeping the tank point under (px, py) fixed. |
| `panBy(dx, dy)`, `resetView()` | Pan; back to zoom 1. |
| `toGrid(px, py)`, `toScreen(gx, gy)` | CSS pixels ↔ tank cells. |

## `draw()` order

1. `drawField()` and blit the image into the tank rectangle.
2. `drawGrid()`.
3. Tank rim; the PML outline (dashed, halfway into the layer) when edges absorb.
4. Objects, clipped to the tank, sorted obstacles → paths → sources →
   receivers, via `drawObject(o, app.isSelected(o), hovered)`; then the curve
   being drawn (`drawDraft`); the draw cursor if it belongs to this view
   (`drawCursor`); in the far-field workspace, or whenever a beam pattern is
   wanted (`app.beamWanted`), the measurement contour
   and the far-field circle (`drawFarFieldDistance`); and the beam pattern
   overlay if it is on (`drawBeamOverlay`). The measurement contour
   (`drawFarFieldContour`) is drawn just after the clip is removed. The far-field
   marks queue their labels in `lateLabels`, which are drawn after the clip
   is removed so a label can run over the tank's rim instead of being cut
   off.
5. The single selected object's pivot and handles (`drawHandles`); the
   box-select rectangle (`drawMarquee`) and lasso outline (`drawLasso`).
6. Scale bar (50 mm).
7. Tank-resize grips (Select tool only) and the live resize preview.

## Gridlines: `drawGrid()`

Uses `app.grid` (`show`, `step`, `opacity`); nothing is drawn while `show`
is false. Lines sit at multiples of `step` from the
tank's top-left corner, only over the visible part of the tank. Every fifth
line is a major line (alpha = opacity); the rest are minor (alpha =
opacity / 2). Minor lines are skipped when closer than 5 px, and everything
when major lines would be. Lines are snapped to half pixels for crispness and
drawn in the theme's `ink` colour.

## Drawing objects: `drawObject(o, selected, hovered)`

`glow` is the theme's `select` colour for every selected object, or the
`hover` colour (the accent colour while the Delete tool is active).
`withLocal(o, fn)` translates, rotates and scales the context into the
object's local frame (1 unit = 1 mm) and passes `px`, the size of one CSS
pixel in local units, so strokes keep a constant on-screen width.

| Object | Drawing |
|---|---|
| Obstacles | `shapePath()` (line, box, circle, lens, closed filled freehand) filled in the material's `fill`; opaque ones hatched (`hatch()` clips to the shape, then rebuilds the path); outlined in `stroke` (or `glow`). Parabolas and open (or outline) freehand obstacles are a thick stroke (`parabolaPath()`, `strokePath()`) in the material's `shell`; parabolas add a focus dot. Partly reflective obstacles use the see-through `partial` colours with a dashed outline or dashed stroke. Refractive obstacles show "n = …", partly reflective ones "R = …%", when selected or hovered. |
| Receiver array | A bar from element 1 to N with a ring at each element; element 1 filled. |
| Receiver | A ring with crosshairs, drawn twice (halo, then colour). |
| Headlight | Reflector shell plus a direction arrow. |
| Line source | A coloured bar along its span, with direction arrows (both ways for *Both sides*). |
| Laser | Housing rectangle behind the face, the face bar over the beam width, dashed rays to the focus and a × at the focus when focused, an arrow. Its label sits at the housing's corner. |
| Linear array | A faint line, a dot per element, and an arrow rotated by the steering angle. |
| Point source, headlight | A dot with a ring that pulses gently. |
| Path (`drawPath`) | In screen space from `paths.poly(o)`: a glow when selected or hovered, a halo, then the curve in the carrier's colour (the theme's `path` colour, dashed, when it carries nothing or an obstacle); filled arrowheads every ~90 px in the direction of travel; a ring at the start of travel; the carrier at `paths.pos(o)` (a dot with a ring for a source, crosshairs for a receiver, and for an obstacle `drawObject(paths.carriedObstacle(o))`); the name next to the carrier. |
| Curve array (`drawCurveArray`) | The curve (halo, then a faint line in the object's colour), a dot per element (sources) or a ring per element with the first filled (receivers), sized to the element spacing; for a steered source an arrow from the middle element in the steering direction; the name at element 1. |

### Drafts and selection shapes

- `drawDraft(d)`: a dashed accent preview of the path being drawn: the line,
  the circle, the freehand stroke, or the pen's Bézier segments plus a rubber
  band to the pointer, with its anchors (the first larger) and handle dots.
- `drawMarquee(m)`, `drawLasso(pts)`: a faint accent fill and a dashed accent
  outline.
- `polyPath(xy, n)`: helper that builds a screen-space path through world
  points.

- `drawCursor(c)`: where a draw tool will put its next point: an accent
  diamond when snapped to the grid, a small cross otherwise.

Labels (`label()`) are drawn with a halo in the theme's canvas font, and kept
inside the view (shifted left or down if they would run off an edge).

### Far-field overlays

- `farFieldInfo()`: where the far field starts, from `RT.farFieldStart` at
  the beam frequency (`app.beamFreq()`). With a source (or a path carrying
  one) selected, for that source alone (`scope: 'source'`); otherwise for the
  whole scene, obstacles included (`scope: 'scene'`). Null without sources.
  `label` is false when the selected source's `farLabel` is off or, for the
  scene, when every source's is.
- `drawFarFieldDistance()`: a dashed accent circle of radius `R` around the
  aperture's centre, a small × at the centre, and a label: "far field of this
  source / the scene beyond … mm (2D²/λ, D = … mm)", or "(2λ, point-like)"
  for small sources, plus ", outside the tank" when the circle reaches past
  no tank corner. The label is skipped when `info.label` is false; the
  circle and × stay.
- `farFieldContourRect()`: the contour's screen rectangle, for the tank's
  size or, while a tank edge is being dragged, the preview size
  (`app.tankDrag`).
- `drawFarFieldContour()`: that rectangle (the one the transform samples,
  `RT.farfieldContour`), dotted accent over a halo. It is drawn after the
  tank clip, because during an outward drag it reaches past the current rim.
  In the Far-field workspace only, it is labelled "beam pattern measured on
  this line" in its bottom-right corner (the scale bar is bottom-left), and
  with reflecting edges it says instead that the beam pattern needs
  absorbing edges. In other workspaces only the line is drawn.
- `drawBeamOverlay(pat)`: the beam pattern (dB, 0 to −40) as a filled curve
  centred on the selected source (or the first source), 0 dB at 0.4 × the
  tank's smaller side, with dashed rings at 0 and −20 dB and a label giving
  the frequency.

## Handles and pivot

- `handlePositions(o)`: `objects.handles(o)` converted to screen positions.
  The app's `pickHandle()` uses it too.
- `drawHandles(o)`: the pivot marker (crosshair and ring with a halo, skipped
  for point sources and receivers); rotate handles as accent dots joined to the
  pivot by a dashed line; Bézier control handles (`ctrl`) as small accent dots
  joined to their anchor; other handles as white squares.
  `handlePositions` adds the anchor's screen position (`asx`, `asy`) for
  control handles.

## Tank grips

`tankGrips()` returns the right-edge, bottom-edge and corner grips with their
cursors; `drawTankGrips()` draws them; `drawTankPreview(d)` draws the dashed
outline and size label while resizing.

## Pitfalls

- `ctx.beginPath()` inside a helper replaces the current path; `hatch()`
  rebuilds the shape path after hatching for this reason.
- Everything in `withLocal` is in millimetres: multiply pixel sizes by `px`.
- New overlay colours belong in the theme's `canvas` block, not inline.
