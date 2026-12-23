# js/ui/themes.js

[← Overview](../../README.md)

## Purpose

Defines the colours of everything drawn on a canvas, for each theme: the wave
colours, the palettes for sources and receivers, the 2D view's overlay colours
and fonts, the waveform panel, and the 3D view. It also generates the Custom
theme from four user colours, and switches themes. The CSS side of each theme
(panels, controls, text) is in [css/style.css](../../css/style.css.md). Loaded
before `objects.js`, because new objects take their colour from the active
palette.

## Exports

| Name | Meaning |
|---|---|
| `RT.themes` | `{ midnight, ivory, mono, contrast, custom }`. Internal ids: `ivory` is **White & Red**, `mono` **Black & White**, `contrast` **High contrast**. |
| `RT.theme`, `RT.themeName` | The active theme and its id (initially Midnight). |
| `RT.applyTheme(name)` | Activates a theme (unknown names fall back to Midnight): sets `RT.theme`, `RT.themeName` and `body.dataset.theme`; removes any inline custom CSS variables, and for Custom sets them on `<body>`. Returns the theme. |
| `RT.customColors` | The current custom colours `{ bg, panel, text, accent }`. |
| `RT.customDefaults` | Their defaults. |
| `RT.setCustomColors(c)` | Merges colours into `RT.customColors`, regenerates `RT.themes.custom`, and re-applies it if Custom is active. |
| `RT.colorMath` | `{ mix, contrast, lum, hexRgb, rgbHex }`: colour helpers (WCAG luminance and contrast ratio). |

`applyTheme` only switches the definitions. `app.setTheme()` does the rest:
saves the choice, recolours objects, resets the wave colours, shows or hides
the custom pickers, rebuilds the inspector and resizes the views.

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
| `css`, `ratios` | Custom theme only: its CSS variables, and the contrast of its text colours against the panel. | `applyTheme`, `app.showCustomTheme` |

### `canvas` keys

| Key | Use |
|---|---|
| `bg` | Behind the tank. |
| `rim`, `sponge` | Tank outline, PML outline. |
| `grip` | Tank-resize grips. |
| `accent`, `accentLine`, `accentInk` | Rotate handle and control handles, their link lines and outline; pivot marker; drafts, box and lasso outlines; resize preview; hover highlight of the Delete tool. |
| `select`, `hover` | Outline of selected / hovered objects. |
| `handleFill`, `handleStroke` | Resize handles. |
| `halo`, `haloWidth`, `markerHalo` | Outline behind labels, markers and paths so they read on any water colour. |
| `ink` | Scale bar and gridlines. |
| `focus` | Parabola focus marker. |
| `hatch` | Opaque obstacle hatching. |
| `nLabel` | "n = …" label on refractive obstacles. |
| `path` | Colour of a Doppler Zone path that carries nothing. |
| `font` | Canvas label font (Schibsted Grotesk in every theme). |
| `materials.{reflective, opaque, refractive, partial}` | `{ fill, stroke, shell }` per material (`shell` is the stroke of parabolas, open freehand obstacles and the headlight reflector). `partial` is added to every theme (built-in and Custom) by `addPartial(t)`: the reflective colours made see-through (`withAlpha`, 30% fill, 60% shell), and `swatch.partial` = `swatch.reflective`. |

### `scope` keys

`bg`, `empty` (empty-panel text), `grid`, `tick`, `sel` (selected lane),
`lane` (separators), `zero` (zero line), `sub` (secondary text), `nameFont`,
`subFont`, `line` (trace width).

## The built-in themes

| | Midnight | White & Red (`ivory`) | Black & White (`mono`) | High contrast (`contrast`) |
|---|---|---|---|---|
| Waves | cyan / teal / black | red / paper / ink | white / black / grey | yellow / black / cyan |
| Palettes | `PAL_DARK`: bright oranges and pastels | `PAL_LIGHT`: dark colours readable on white | Greys, all ≥ 6:1 on black | Vivid yellow, orange, magenta, cyan, green, white |
| Halo | Translucent black, 4 px | White, 4 px | Black, 4 px | Black, 5 px |
| Fonts | Schibsted Grotesk 12.5 / 13 / 12 px | same | same | 14 / 14 / 13 px, bolder |

Black & White is White & Red inverted: black where it was white, white where it
was red.

## The Custom theme: `buildCustom(c)`

From `{ bg, panel, text, accent }`:

| Derived | Rule |
|---|---|
| `dark` | Panel luminance < 0.3. |
| `accentDim` (selection background) | Panel mixed 20% (dark) or 12% (light) toward the accent. |
| `muted` (secondary text) | Text mixed 30% toward the panel, then pulled back toward the text until it reaches 4.5:1 against both the panel and `accentDim`. |
| `accentText` | The accent if it reaches 4.5:1 on `accentDim`, else the text colour. |
| `onAccent` | Black or white, whichever contrasts more with the accent. |
| Lines | Panel mixed 14% and 45% toward the text. |
| Select arrow | An SVG data URL stroked in the text colour. |
| Palette | `PAL_DARK` or `PAL_LIGHT` by `dark`. |
| Wave defaults | Peak = accent, flat = panel, trough = text. |
| Canvas, scope, 3D | From the same colours (for example halo = panel, ink = text, refractive tint = accent). |

`ratios` records the contrast of text, secondary text and accent text on the
panel, shown under the pickers. The theme's `css` map holds every CSS custom
property; `applyTheme('custom')` sets them inline on `<body>`, and switching to
any other theme removes them again.

## Helpers

- `withAlpha(c, a)`: a `#rrggbb` or `rgb(a)(…)` colour with alpha `a`.
- `addPartial(t)`: adds the partly reflective material's colours to a theme
  if it has none (run over every built-in theme, and at the end of
  `buildCustom`).

## Adding a theme

1. Add an entry to `RT.themes` with every key above (copy an existing one).
2. Add a `body[data-theme='<id>']` block of CSS variables to `style.css`
   (every structural rule uses the variables, so usually nothing else is
   needed).
3. Run the contrast audit: every text element at least 4.5:1 and 12 px.
4. Document it in the user manual.
