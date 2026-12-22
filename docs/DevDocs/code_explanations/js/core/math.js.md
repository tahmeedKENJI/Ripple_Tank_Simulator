# js/core/math.js

[← Overview](../../README.md)

## Purpose

The few matrix operations the 3D view needs, so the project does not depend on
a maths library. All matrices are 4×4, column-major `Float32Array`s, the layout
WebGL's `uniformMatrix4fv` expects.

## Exports: `RT.m4`

| Function | Returns | Meaning |
|---|---|---|
| `perspective(fovy, aspect, near, far)` | 4×4 | OpenGL-style perspective projection. `fovy` in radians. |
| `lookAt(eye, target, up)` | 4×4 | View matrix for a camera at `eye` looking at `target`. |
| `multiply(a, b)` | 4×4 | Matrix product `a × b` (apply `b` first). |

Private helpers: `sub`, `dot`, `cross`, `norm` on 3-vectors (arrays).

## Use

`render3d.draw()` builds `mvp = multiply(perspective(0.75, aspect, 5, 8000),
lookAt(eye, target, [0, 1, 0]))` once per frame.

## Notes

- Column-major: element (row r, column c) is at index `c × 4 + r`.
- `lookAt` builds the view matrix directly from the camera's axes, so no
  general matrix inverse is needed.
