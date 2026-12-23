# js/ui/icons.js

[← Overview](../../README.md)

## Purpose

The ribbon's icons: small line drawings in SVG, stroked with `currentColor`
so they take the theme's text colour (and the accent text colour when a
toggle is on). No image files, so the page still works from `file://`.

## Exports: `RT.icons`

| Name | Meaning |
|---|---|
| `svg(name)` | The markup of icon `name`: a 20 × 20 px `<svg class="svg-ic">` with a 24-unit viewBox, 1.8-unit round strokes, `aria-hidden`. |
| `fill(root = document)` | Puts the icon named by `data-icon` inside every such element under `root` (skipping ones already filled with that icon). Called once by the app at start-up. |
| `set(el, name)` | Switches an element's icon (the Play / Pause button). |
| `names` | The available names. |

## Icons

`play`, `pause`, `step`, `reset`, `clear`, `grid`, `opacity`, `spacing`,
`magnet` (snap to grid), `angle` (snap rotation), `angleStep` (rotation
interval), `wave` (wave speed), `speed` (playback speed), `gain`,
`edgeAbsorb` (dashed square), `edgeReflect` (solid square with a bounce),
`tank` (tank size), `fit` (fit tank to view).

## Adding an icon

Add an entry to `P` with the inner SVG markup, drawn on a 24-unit grid with
strokes (fills only where a solid shape reads better, with
`fill="currentColor" stroke="none"`). Use it with `data-icon="name"` and give
the control a `data-tip`.
