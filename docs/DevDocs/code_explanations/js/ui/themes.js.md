# js/ui/themes.js

[← Overview](../../README.md)

## Purpose

Defines the colours of everything drawn on a canvas, for each theme: the
wave colours, the palettes for sources and receivers, the 2D view's overlay
colours and fonts, the waveform panel, and the 3D view. The CSS side of each
theme (panels, controls, text) is in [css/style.css](../../css/style.css.md).
Loaded before `objects.js`, because new objects take their colour from the
active palette.

## Exports

| Name | Meaning |
|---|---|
| `RT.themes` | `{ midnight, ivory }`: the theme definitions. `ivory` is the internal id of **White & Red**. |
| `RT.theme` | The active theme object (initially `midnight`). |
| `RT.themeName` | Its id. |
| `RT.applyTheme(name)` | Sets `RT.theme` and `RT.themeName` (unknown names fall back to `midnight`), sets `document.body.dataset.theme` so the CSS follows, and returns the theme. |

`applyTheme` only switches the definitions. `app.setTheme()` does the rest:
saves the choice, recolours objects, resets the wave colours, rebuilds the
inspector and resizes the views.

## Theme structure

| Key | Contents | Read by |
|---|---|---|
| `label` | Name shown in the Theme menu. | `app.bindToolbar` |
| `wave` | `{ peak, flat, trough }` default wave colours (hex). | `app.setTheme`, Reset button, `render2d` initial LUT |
| `palette.source`, `palette.receiver` | Colour lists; object k of a kind gets colour `k mod length`. | `objects.paletteColor` |
| `canvas` | 2D overlay styling (below). | `render2d.js` |
| `scope` | Waveform panel colours and fonts. | `scope.js` |
| `gl` | 3D colours: `clear`, `wall`, `opaque`, `refr` (RGB 0–1), `refrMix`, `spec`. | `render3d.js` |
| `swatch` | Colour per obstacle material for the inspector and object list. | `inspector.js` |

### `canvas` keys

| Key | Use |
|---|---|
| `bg` | Behind the tank. |
| `rim`, `sponge` | Tank outline, PML outline. |
| `grip` | Tank-resize grips. |
| `accent`, `accentLine`, `accentInk` | Rotate handle fill, its dashed line, its outline; pivot marker; resize preview. |
| `select`, `hover` | Outline of the selected / hovered object. |
| `handleFill`, `handleStroke` | Resize handles. |
| `halo`, `haloWidth`, `markerHalo` | Outline behind labels and markers so they read on any water colour. |
| `ink` | Scale bar and gridlines. |
| `focus` | Parabola focus marker. |
| `hatch` | Opaque obstacle hatching. |
| `nLabel` | "n = …" label on refractive obstacles. |
| `font` | Canvas label font. |
| `materials.{reflective, opaque, refractive}` | `{ fill, stroke, shell }` per material (`shell` is the stroke of parabolas and the headlight reflector). |

### `scope` keys

`bg`, `empty` (empty-panel text), `grid`, `tick`, `sel` (selected lane),
`lane` (separators), `zero` (zero line), `sub` (secondary text), `nameFont`,
`subFont`, `line` (trace width).

## The two themes

| | Midnight | White & Red (`ivory`) |
|---|---|---|
| Waves | cyan `#00ffff` / teal `#008080` / black | red `#c42b1c` / paper `#fbfaf8` / ink `#3b3633` |
| Palettes | Bright oranges and pastels on dark | All dark enough to read as text on white (≥ 4.5:1) |
| Fonts | Monospace | Schibsted Grotesk |
| Halo | Translucent black | White, 4 px |

## Adding a theme

1. Add an entry to `RT.themes` with every key above (copy an existing one).
2. Add `body[data-theme='<id>']` variable overrides (and any structural rules)
   to `style.css`.
3. Check both the canvas and the panels for contrast; if the theme is light,
   apply the same legibility rules as White & Red.
4. Document it in the user manual.
