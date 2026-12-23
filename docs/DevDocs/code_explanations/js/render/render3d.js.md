# js/render/render3d.js

[← Overview](../../README.md)

## Purpose

The 3D view: the water as a lit height-field mesh in WebGL2, with reflective
obstacles raised as walls, opaque ones as low blocks, refractive regions
tinted, and coloured posts for sources and receivers. It owns its camera and
its mouse controls.

## Exports

`RT.Render3D`, a class. `app.js` creates one on `#c3d`. If WebGL2 is missing
or a shader fails to compile, `ok` stays false, the error is logged, and the
app shows the "needs WebGL2" message.

## Shaders

| Program | Stage | What it does |
|---|---|---|
| Surface | vertex | Per vertex: grid position `a_xy`, height `a_h`, material `a_mat`. Height becomes `tanh(a_h × gain) × u_hs` (the same compression as 2D). Reflective vertices are lifted to 16 (walls), opaque to `6 + 0.3 × height` (blocks). Positions are centred on the tank. |
| Surface | fragment | Normal from screen-space derivatives of the position (`dFdx`, `dFdy`), so no normal buffer is needed. Diffuse plus Blinn-Phong specular from a fixed light. Base colour from the three wave colours (trough → flat → peak), replaced by the wall or opaque colour, or mixed with the refractive tint; partly reflective cells (`a_mat` 4) are mixed 45% towards the wall colour. |
| Markers | vertex + fragment | Coloured lines (posts) and round points (caps). |

## Mesh

`buildMesh()` creates, for the current W × H:

- `a_xy`: static buffer of cell coordinates;
- `a_h`: dynamic buffer, refreshed every frame from `sim.p`;
- `a_mat`: dynamic buffer, refreshed only when `sim.mediumVersion` changes (every step while an obstacle moves);
- an index buffer of two triangles per grid square (`Uint32` indices, since
  large tanks exceed 65 536 vertices).

`draw()` rebuilds the mesh when the tank size changes.

## Camera

| Property | Meaning |
|---|---|
| `yaw`, `pitch` | Orbit angles; pitch limited to 0.08–1.52 rad. |
| `dist` | Distance from the target; 80–3000. |
| `target` | Look-at point on the water plane (tank centre is the origin). |

| Method / input | Effect |
|---|---|
| `resetCamera()` | Default angles; distance from the tank size; target at the centre. Also on double-click and after a tank resize. |
| Drag | Orbit (yaw, pitch). |
| Right-drag, middle-drag, Shift+drag | `pan(dx, dy)`: moves the target across the water plane so the surface follows the pointer, accounting for yaw and the foreshortening at low pitch; limited to 75% of the tank size from the centre. |
| Wheel | Zoom (`dist × exp(deltaY × 0.001)`). |

## `draw()`

1. Rebuild the mesh if the tank size changed; clear to the theme's colour.
2. Camera: `eye` from yaw, pitch, dist around the target;
   `mvp = perspective × lookAt` (see [math.js](../core/math.js.md)).
3. Upload heights (and materials if changed); set the uniforms (wave colours,
   theme 3D colours, gain, height scale `hs = 7`, eye); draw the mesh.
4. Posts: one per point source, receiver, headlight, laser and path carrier
   (at its current position); posts every
   ~50 mm along line sources and arrays; one per element of receiver arrays
   and of curve arrays (sources and receivers on a curve), skipping points
   outside the tank. Each runs from the surface height at
   its foot up to 26 (sources) or 34 (receivers), with a round cap. Marker
   buffers are rebuilt each frame (`STREAM_DRAW`).

## `resize()`

Sizes the canvas to its container at up to 2× device pixel ratio.

## Pitfalls

- The view only draws when it is visible (`app.frame` checks the view mode).
- Keep the height compression the same as the 2D view's, so the two views agree.
- Colours come from `RT.theme.gl` and `app.colors`; do not hard-code them.
