# css/style.css

[← Overview](../README.md)

## Purpose

All page styling: the layout of the top bar, side panels, stage and waveform
panel, and every theme. Canvas colours are not here; they live in
[js/ui/themes.js](../js/ui/themes.js.md).

## One design, several themes

Every theme shares one structure: square controls (no rounded corners),
sentence-case labels, the Schibsted Grotesk typeface (bundled in `fonts/`,
loaded by the `@font-face` rule at the top), a square accent-coloured slider
thumb, and a custom select arrow. The structural rules use **only custom
properties** for colours and a few sizes, so a theme is just a block of
variables:

| Theme | Where its variables are set |
|---|---|
| Midnight (default) | `:root` |
| White & Red | `body[data-theme='ivory']` |
| Black & White | `body[data-theme='mono']` |
| High contrast | `body[data-theme='contrast']` (plus three rules forcing black text and icons on yellow selected rows, and underlined bold hint text) |
| Custom | Inline on `<body>`, set by `RT.applyTheme('custom')` from `RT.themes.custom.css` |

`RT.applyTheme()` sets `body.dataset.theme`, so switching themes is one
attribute change.

### Variables

| Variable | Use |
|---|---|
| `--bg` | Ground behind the tank. |
| `--panel`, `--panel-2` | Panels and bars; hover and raised backgrounds. |
| `--line`, `--line-strong` | Hairlines; control borders. |
| `--text`, `--muted` | Main and secondary text. |
| `--accent` | Active buttons, slider thumbs, focus rings, the scope grip. |
| `--accent-dim`, `--accent-text` | Selected tool and object-list row: background and text. |
| `--accent-strong`, `--on-accent` | Pressed accent button; text on an accent fill. |
| `--active-bg` | Pressed ordinary button. |
| `--danger`, `--danger-dim` | Delete buttons and the delete tool icon; their hover background. |
| `--overlay` | Floating panels (zoom control, drawing hint). |
| `--ic`, `--ic-src`, `--ic-rcv` | Tool icon colours. |
| `--bw`, `--focus` | Border width (2 px in High contrast) and focus-ring width. |
| `--fs`, `--fs-small` | Base and small font sizes (15 / 13.5 px in High contrast). |
| `--select-arrow` | SVG data URL of the select arrow, in the theme's text colour. |
| `--font-ui` | Typeface stack. |
| `color-scheme` | `dark` or `light`, for native widgets. |

## Sections, in file order

| Section | Contents |
|---|---|
| Header comment, `@font-face` | The theme list; the bundled font. |
| Theme variables | `:root` and the `ivory`, `mono` and `contrast` blocks, plus High contrast's few extra rules. |
| Base | Box sizing, full-height flex body, buttons (`.on`, `.danger`, `:disabled`, focus ring), selects, number inputs, checkboxes, colour inputs, range sliders, `kbd`, `.muted`, `.small`, `.hidden`, `.unit`. |
| Workspaces | `body[data-ws='tank'] [data-ws='doppler']` and the reverse hide the other workspace's elements. (The workspace buttons use `data-workspace` so they are not hidden by this rule.) |
| Top bar | `#topbar`, `.brand` (its "prototype" tag hidden below 1600 px), `.group`, `.seg`, `.ctl`, compact buttons, `.clock`, `.speed-out`, `#preset`. |
| Layout | `main`; `#tools` (`var(--w, 214px)`) and `#inspector` (`var(--w, 312px)`), both `flex: none`; `h3`; `.ws-tools` groups; `.tool` buttons and their selected state; icons (`.ic.src`, `.ic.rcv`, `.ic.del`); `.mat`, `.tank-size`, `.grid-ctl`, `.wave-ctl` (wave speed block), `.res-warn` (resolution warning: body text with a `--danger` bar on the left, so it reads in every theme), `.colors`, `.custom-theme` (with the `.contrast.warn` readout), `.hint`; `#stage`, `.view`, `.overlay-hint`, `.draw-hint` (the tool hint centred above the bottom of the 2D view), `#scopePanel`, `.scope-head`, range controls, `.scope-grip`. |
| Inspector | `.prop-head`, `.row` / `.row.num` (label, slider, number box, 38 px unit column so "mm/s²" fits), `.btn-row`, `.info`, `#objlist` rows. |
| Tones editor | `.tones`, `.tone-row` grid. |
| Side panel grips | `.side-grip`: an 8 px flex item with −4 px margins, so it overlaps the panel border without taking space; its `::after` line turns accent on hover and while dragging. `body.resizing-x` keeps the col-resize cursor and stops text selection during a drag. The narrow-window media query also uses `var(--w, …)`. |
| Collapsible panels | `.collapse-btn`, `.side.collapsed` rails with vertical `.rail-label`, the collapsed scope panel. Id-based rules, because `#tools` width would otherwise win on specificity. |
| 2D zoom control | `.zoom-ctl`. |

## Rules to keep

- **Legibility**: every text element at least 4.5:1 contrast and 12 px in
  every theme (High contrast reaches 10:1). Check with the contrast audit
  after any change.
- **Colours only through variables** in structural rules, so all five themes
  follow automatically. A hard-coded colour breaks at least one theme.
- **No tabular figures**: in Schibsted Grotesk they space out punctuation.
- **Sentence case**: no `text-transform: uppercase` and no letter spacing on
  labels.
- **Specificity**: panel widths are set by id, so collapsed-state rules must
  also use ids (`#tools.collapsed`).
- **User widths go through `--w`**, never an inline `width`: an inline width
  would beat the collapsed rule and a collapsed panel would stay wide.
- **`data-ws` is reserved** for marking workspace-specific elements.
