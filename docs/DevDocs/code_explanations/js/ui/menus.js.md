# js/ui/menus.js

[← Overview](../../README.md)

## Purpose

Three small interface components with no knowledge of the simulator: the
menu bar, the floating tooltip, and the dialogs. The app supplies the menu
contents and decides what the dialogs do.

## Exports

| Name | Meaning |
|---|---|
| `RT.MenuBar` | Class: a menu bar built from a definition. |
| `RT.tips` | The floating tooltip for `data-tip` elements. |
| `RT.dialogs` | Opening `<dialog>` elements, and a promise-based `confirm()`. |

## `RT.MenuBar`

`new RT.MenuBar(nav, menus)` fills `nav` with one button per menu. A
definition is an array of `{ id, label, items }`, where `items` is an array
or a function returning one (functions are re-run every time the menu opens,
so items reflect the current state). An item is one of:

| Item | Fields |
|---|---|
| Command | `label`, `key` (shortcut text shown on the right), `action`, `disabled`, `title` |
| Check or radio | as a command, plus `checked` (and `radio: true` for a dot instead of a tick) |
| Submenu | `label`, `sub` (items or a function returning them), `disabled` |
| Separator | `{ sep: true }` |
| Heading | `{ header: 'text' }` |

Behaviour:

- Pressing a menu button opens its popup; pressing it again closes it. While
  a menu is open, pointing at another menu button opens that one.
- A popup is a `div.menu-pop` with `role="menu"`, appended to `body` and
  positioned (fixed) under its button, kept inside the window. Items are
  `button.mi` with the right ARIA role and `aria-checked`.
- Hovering an item with a submenu opens it after 110 ms to the right (or to
  the left if there is no room); hovering another item closes deeper
  submenus.
- Keyboard: on a menu button, <kbd>Enter</kbd>/<kbd>Space</kbd>/<kbd>↓</kbd>
  open the menu and focus its first item; <kbd>←</kbd>/<kbd>→</kbd> move
  between menu buttons. In a popup, <kbd>↑</kbd>/<kbd>↓</kbd> move,
  <kbd>→</kbd> opens a submenu or the next menu, <kbd>←</kbd> closes a
  submenu or moves to the previous menu, <kbd>Esc</kbd> closes and returns
  focus to the menu button. <kbd>Esc</kbd> anywhere closes an open menu
  (captured before the app's own key handling).
- Clicking outside, resizing the window or leaving it closes the menus.
- Choosing a command closes the menus first, then runs its `action`.

| Member | Meaning |
|---|---|
| `isOpen` | True while a menu is open (the app ignores its own shortcuts then). |
| `open(id, focusFirst)`, `close()` | Open or close a top-level menu. |
| `popup(items, level)` | Builds one popup (internal). |

## `RT.tips`

`init()` listens on the document: hovering an element with `data-tip` shows
its text after 350 ms; focusing one with the keyboard (`:focus-visible`)
shows it at once; leaving, blurring, pressing a pointer or <kbd>Esc</kbd>
hides it. The label (`#tip`) is placed below the element, centred and kept
inside the window (above it if there is no room below). `hide()` is also
called when a menu opens.

## `RT.dialogs`

| Member | Meaning |
|---|---|
| `init()` | Makes every `[data-close]` button close its dialog, and a click on the backdrop close it too. |
| `open(selector)` | `showModal()` the dialog (modal: focus stays inside, <kbd>Esc</kbd> closes). |
| `confirm(title, text, okLabel)` | Shows `#dlgConfirm` and resolves to true if OK was pressed, false if it was cancelled or closed. |

## Notes

- Text in menus comes from the app's definitions; keep labels in sentence
  case and short, and put shortcuts in `key`, not in the label.
- Popups live outside the menu bar in the DOM, so CSS for them is keyed on
  `.menu-pop` and `.mi`, not on `#menus`.
