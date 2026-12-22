# css/style.css

[← Overview](../README.md)

## Purpose

All page styling: the layout of the top bar, side panels, stage and waveform
panel, and both themes. Canvas colours are not here; they live in
[js/ui/themes.js](../js/ui/themes.js.md).

## How the two themes work

- **Midnight** (default) is defined on `:root` through CSS custom properties.
- **White & Red** overrides those properties, plus a set of extra rules, under
  `body[data-theme='ivory']`. `RT.applyTheme()` sets `body.dataset.theme`, so
  switching themes is one attribute change.
- Most rules use the variables, so they follow the theme automatically. Extra
  White & Red rules exist where the look differs in structure (square controls,
  sentence case, sizes), not just colour.

### Variables

| Variable | Use |
|---|---|
| `--bg`, `--panel`, `--panel-2` | Page ground, panel and raised backgrounds |
| `--line`, `--line-strong` | Borders |
| `--text`, `--muted` | Main and secondary text |
| `--accent`, `--accent-dim`, `--on-text` | Active state, its tint, text on an accent fill |
| `--danger` | Delete buttons |
| `--hover-bg`, `--overlay` | Hover and floating backgrounds |
| `--ic`, `--ic-src`, `--ic-rcv` | Tool icon colours |
| `--radius`, `--radius-sm` | Corner radii (0 in White & Red) |
| `--font-ui`, `--font-mono` | Typefaces |

## Sections, in file order

| Section | Contents |
|---|---|
| Header comment, `:root` | Midnight variables, base font size 13 px. |
| Base | Box sizing, full-height flex body, buttons, inputs, `kbd`, `.muted`, `.small`. |
| Top bar | `#topbar`, `.group`, `.seg` (segmented view switch), `.ctl`, `.clock`, `.speed-out`. |
| Layout | `main` flex row; `#tools` (196 px) and `#inspector` (300 px); `h3` section headings; `.tool` buttons and icons; `.mat`, `.tank-size`, `.grid-ctl` (grid and snap controls), `.colors`, `.hint`; `#stage`, `#views`, `.view`, `.hidden`, `#scopePanel`, `.scope-head`. |
| Inspector | `.prop-head` (swatch and name), `.row` (label, slider, number box), number inputs, `.btn-row`, `#objlist` rows. |
| Collapsible panels | `.collapse-btn`, `.side.collapsed` rails with vertical `.rail-label`, the collapsed scope panel. Id-based rules, because `#tools` width would otherwise win on specificity. |
| 2D zoom control | `.zoom-ctl` floating over the 2D view. |
| White & Red | `@font-face` for Schibsted Grotesk; the variable overrides; then rules for buttons, top bar, selects and inputs, range sliders, side panels, inspector, stage and collapse rails. |
| Later additions (both themes) | Scope range controls (`#vfixed`, `.scope-desc`, hidden below 1250 px), the scope grip (`.scope-grip`), and the tones editor (`.tones`, `.tone-row` grid), which ends with its own White & Red size rules. |

## Rules to keep

- **White & Red legibility**: every text element at least 4.5:1 contrast and
  12 px. When adding text with a smaller base size (for example `.unit` labels
  at 11 px), add it to the White & Red size rules.
- **No tabular figures** in White & Red: in Schibsted Grotesk they space out
  punctuation.
- **Sentence case** in White & Red: no `text-transform: uppercase` and no
  letter spacing on labels (Midnight's `h3` uses both, and White & Red undoes
  them).
- **Specificity**: panel widths are set by id, so collapsed-state rules must
  also use ids (`#tools.collapsed`), including the White & Red variants.
- Check every visual change in both themes.
