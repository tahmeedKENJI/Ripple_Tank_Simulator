# js/ui/inspector.js

[← Overview](../../README.md)

## Purpose

The right-hand panel: the form for the selected object (**Properties**) and
the list of all objects (**Objects**). The form is generated from
`RT.objects.schema(o)`, so adding a setting to an object needs no form code
here.

## Exports

`RT.Inspector`, a class: `new RT.Inspector(propsEl, listEl, app)`.

## Private helpers

| Helper | Meaning |
|---|---|
| `esc(s)` | HTML-escapes text (names are user-editable). |
| `getVal(o, key)` | A field's value; `angleDeg` is derived from `o.angle`, rounded to 0.1°. |
| `fmt(v, step)` | Formats a number to the field's step precision (0, 1 or 2 decimals). |
| `lambdaText(o)` | "λ ≈ 20.0 / 15.0 mm in open water" for every tone (`C_CELLS / f`, so it follows the wave speed); for a chirp, "λ ≈ start → end mm … (sweep)". |
| `freqsOf(o)` | The frequencies a source sends: its tones, or a chirp's start and end. |
| `resolutionWarning(o)` | Empty, or a warning when the shortest wavelength of `freqsOf(o)` is under `MIN_CELLS_PER_WAVE` (6) cells: it travels too slowly and unevenly, and (at 3.2 mm or less) barely leaves the source. Suggests a lower frequency or a higher wave speed. |
| `KIND_ICON` | Icons for the object list. |

## Methods

### `build()`

Rebuilds the form for `app.selected`. With several objects selected it shows a
summary instead ("N objects selected", a short help line, **Duplicate all**
and **Delete all**); with none, a hint. For one object:

1. Header: colour swatch, editable name (`data-key="name"`), type label.
2. One row per schema field:
   - action fields (`action: true`) → a full-width `<button data-action>`
     that calls `app[key](o)` (Send pulse → `app.sendPulse(o)`);
   - checkbox fields (`check: true`) → `<label class="row check">` with an
     `<input type="checkbox" data-check>`, checked unless the value is
     `false`. They use `data-check`, not `data-key`, so the value loops in
     the binding and in `refresh()` leave them alone;
   - option fields → `<select data-key>`;
   - numeric fields → `<input type="range" data-key>` plus
     `<input type="number" data-num>`, both with the field's min, max and step.
   Rows with a `showIf` that is false get the `hidden` class.
3. For sources, the tones editor (`tonesHtml`).
4. Position line; for paths, an info line (`data-info`) with the length and
   live speed; Duplicate and Delete buttons; for sources the wavelength line
   and a resolution warning paragraph (`data-reswarn`, class `res-warn`,
   hidden when there is nothing to warn about).
5. Binds the inputs:
   - **Sliders and selects** apply on `input` / `change`. `angleDeg` sets
     `o.angle`, passed through `app.snapAngle` (so the slider follows
     rotation snap). Name and material changes rebuild the object list. A
     select change rebuilds the form, since it can show or hide rows.
   - **Number boxes** apply valid in-range values as you type; on `change`
     (Enter or blur) they clamp to the range, round integer-step fields, apply
     and reformat. Typed angles are applied exactly (no snapping).
   - **Checkboxes** set the value on `change` and call `refresh()` only:
     they are display settings (the far-field label), so they skip
     `objectChanged`, which would restart the far-field average.
   - Every other change calls `app.objectChanged(o)` then `refresh()`.

### `tonesHtml(o)` / `bindTones(o)`

The FDM editor: a header with **Add tone** (disabled at `RT.MAX_TONES`), column
headings, one row per extra tone (number boxes for frequency 3–`FREQ_MAX`
(100) Hz, amplitude 0–3, phase ±180°, and a × button), and a note. Adding a
tone picks 5 Hz above the highest tone so far (or 3 Hz below the lowest if
that passes `FREQ_MAX`) with the main amplitude. Boxes apply valid values as you type and clamp
on change. With the Chirp waveform the note says that extra tones are silent.

### `refresh()`

Pushes the current object's values into the existing form without rebuilding
it, skipping whichever input has focus (so typing is never overwritten).
Updates checkboxes and `showIf` visibility, the position line, the path info line
(`RT.paths.info`), the wavelength line and the resolution warning. The app calls it during drags, key
rotations, and every frame while a path is selected.

### `buildList()`

Renders `#objlist`: icon (in the object's colour, material swatch, or the
theme's path colour), name, type or material ("Path", "Path · Tx", "Path · Rx",
"Path · obstacle" for paths, checked before the material; a material's
`short` label if it has one, else its first word), and a × button. Clicking a row selects; Shift+click toggles it in
the selection; clicking × deletes. Every selected row is highlighted.

## How a value flows

```
input event → o[key] = value → app.objectChanged(o) → dirty flags → rebuilt next frame
                             → inspector.refresh()  → other fields, position, λ
```

## Pitfalls

- `build()` replaces the whole form; call `refresh()` instead while the user
  might be typing.
- Every field in `schema()` must be readable with `getVal()`; special keys
  (like `angleDeg`) need handling in both `getVal` and the bindings.
