# Ripple Tank Simulator: user manual

This manual covers everything you can do in the simulator. For how the code
works, see [dev_docs.md](dev_docs.md).

The simulator has three **workspaces**, chosen in the **Workspace** menu:

- **Stationary**: sources, receivers and obstacles that stay where you put
  them. Most of this manual describes what they do.
- **Doppler**: sources, receivers and obstacles that move along paths you
  draw, to show the Doppler effect. See [section 15](#15-the-doppler-workspace).
- **Far field**: a big tank and short waves for studying how antennas and
  arrays radiate far away (beam patterns), as in communications. See
  [section 16](#16-the-far-field-workspace).

Each workspace keeps its own objects and tank size; everything else
(playback, wave speed, views, grid, themes) is shared. The current
workspace's name is shown at the right of the menu bar.

## Contents

1. [Starting the simulator](#1-starting-the-simulator)
2. [The screen](#2-the-screen)
3. [The menu bar](#3-the-menu-bar)
4. [The ribbon](#4-the-ribbon)
5. [Adding objects](#5-adding-objects)
6. [Selecting and editing objects](#6-selecting-and-editing-objects)
7. [Sources](#7-sources)
8. [Multiple frequencies (FDM)](#8-multiple-frequencies-fdm)
9. [Detectors](#9-detectors)
10. [Obstacles](#10-obstacles)
11. [The tank](#11-the-tank)
12. [Grid and snapping](#12-grid-and-snapping)
13. [Views and viewports](#13-views-and-viewports)
14. [The waveform panel](#14-the-waveform-panel)
15. [The Doppler workspace](#15-the-doppler-workspace)
16. [The Far-field workspace](#16-the-far-field-workspace)
17. [Appearance: themes and colours](#17-appearance-themes-and-colours)
18. [Panels and layout](#18-panels-and-layout)
19. [Presets](#19-presets)
20. [Saved page state](#20-saved-page-state)
21. [Keyboard and mouse reference](#21-keyboard-and-mouse-reference)
22. [Units, limits and what the physics does](#22-units-limits-and-what-the-physics-does)
23. [Tips and troubleshooting](#23-tips-and-troubleshooting)

---

## 1. Starting the simulator

Open `index.html` in a modern browser (Chrome, Edge, Firefox or Safari). There
is nothing to install and no build step. The page works straight from disk
(`file://`) or from any static web server, for example:

```bash
python3 -m http.server 8000
```

Then browse to `http://localhost:8000`.

The 3D view needs WebGL2. If the browser does not provide it, the 3D view
shows a message and everything else still works.

On first start, the Stationary workspace opens with the **Double slit**
preset, running at 0.10× real time.

## 2. The screen

| Area | Where | What it holds |
|---|---|---|
| Menu bar | Top | **File**, **Edit**, **View**, **Create**, **Workspace**, **Preferences** and **Help** menus ([section 3](#3-the-menu-bar)), and the current workspace's name on the right. |
| Ribbon | Under the menu bar | Icon controls for playback, the grid and snapping, and the simulation (wave speed, playback speed, gain, edges, tank size). Hover over an icon, or move to it with <kbd>Tab</kbd>, to see its name ([section 4](#4-the-ribbon)). |
| Tools panel | Left | Editing and selection tools, and the tools that create objects: paths (Doppler workspace only), sources, detectors and obstacles. |
| Tank view | Centre | The water, in the 2D top view, the 3D view or both, plus up to two extra viewports ([section 13](#13-views-and-viewports)). |
| Waveform panel | Bottom | A scrolling scope with one lane per source and per receiver. |
| Properties panel | Right | Every setting of the selected object, and the list of all objects. |

## 3. The menu bar

Click a menu's name to open it; while one is open, moving to another name
opens that one. Items with **›** open a submenu. The keyboard works too:
<kbd>Tab</kbd> to a menu name, then <kbd>Enter</kbd> or <kbd>↓</kbd> opens it,
<kbd>↑</kbd> <kbd>↓</kbd> move, <kbd>→</kbd> opens a submenu (or the next
menu), <kbd>←</kbd> goes back, <kbd>Enter</kbd> chooses and <kbd>Esc</kbd>
closes. Keyboard shortcuts are shown next to the items that have one; a dot
or tick marks the current choice.

| Menu | Items |
|---|---|
| **File** | **Restore defaults…**; **Save preset…** (<kbd>Ctrl</kbd>+<kbd>S</kbd>); **Load preset ›** (this workspace's built-in presets, your presets saved in this browser, and **From file…**); **Delete saved preset ›**. See [section 19](#19-presets). |
| **Edit** | The editing tools: **Select / move**, **Box select**, **Lasso select**, **Delete tool**; then **Delete selection**, **Duplicate selection**, **Select all**. |
| **View** | **2D top**, **3D**, **Split**; **Add viewport ›** (2D view or Beam pattern), **Close extra viewports**, **Beam pattern on the tank**; **Gridlines**; show or hide the **Tools**, **Properties** and **Waveform** panels; **Zoom in**, **Zoom out**, **Fit tank in view**. |
| **Create** | **Sources ›**, **Detectors ›**, **Obstacles ›** (including the **Material ›** for new obstacles) and **Paths ›** (available in the Doppler workspace only). Choosing an item picks that tool, as if you had clicked it in the tools panel. |
| **Workspace** | **Stationary**, **Doppler**, **Far field**. |
| **Preferences** | **Theme ›** and **Colours…** (wave colours and the Custom theme's colours). See [section 17](#17-appearance-themes-and-colours). |
| **Help** | **Keyboard shortcuts** (<kbd>?</kbd>): a list of every key and mouse action. **User manual**: opens this manual. |

## 4. The ribbon

The ribbon's controls are icons. Hover over one (or move to it with
<kbd>Tab</kbd>) and its name appears in a floating label. Toggle icons are
highlighted while they are on.

### Playback

| Control | What it does |
|---|---|
| **Play / Pause** (or <kbd>Space</kbd>) | Starts and stops time. The icon shows what a click will do. |
| **Step** | Pauses, then advances 10 solver steps (1/60 s of simulated time at the default wave speed). Press it repeatedly to move forward frame by frame. |
| **Reset waves** | Flattens the water, restarts the clock at 0 and clears all waveforms. Objects stay. Sources ramp up again from zero, and moving sources, receivers and obstacles go back to the start of their paths. |
| **Clear tank** | Removes every object in the current workspace and resets the waves. Object names start again from S1, R1, Line 1 and so on. |
| **Clock** (`t = … s`) | Simulated time since the last reset. |

### Grid

| Control | What it does |
|---|---|
| **Gridlines** | Shows or hides the gridlines (also in the View menu). |
| **Gridline opacity** | How strongly the gridlines show. |
| **Grid spacing** | Distance between gridlines, 2–200 mm. |
| **Snap to grid** | Pivots and drawn points land on grid points. |
| **Snap rotation** | Rounds angles to the interval in the box next to it (0.5–180°). |

See [section 12](#12-grid-and-snapping) for details.

### Simulation

| Control | What it does |
|---|---|
| **Wave speed** | Slider and box, 50–1000 mm/s (default 300). Changing it restarts the waves. Its tooltip says which frequencies stay sharp at that speed. See [section 11](#11-the-tank). |
| **Playback speed** | Fraction of real time, from 0.01× to 1× on a logarithmic slider (default 0.10×). The value shows next to it. Playback speed does not depend on the display's refresh rate. |
| **Gain** | Display contrast, from 0.3 to 10 (default 2.5). Wave heights are compressed so faint waves stay visible next to strong ones; higher gain shows faint waves more strongly. It changes only the picture, not the physics or the waveforms. |
| **Edges: absorbing / reflective** | **Absorbing** (dashed square icon): waves leave the tank as if it were open water (a perfectly matched layer, shown as a dashed line just inside the rim). **Reflective** (solid icon): the tank wall reflects waves like a hard wall. The current choice is highlighted. |
| **Tank size** | Width × height in mm; type a value and press <kbd>Enter</kbd>. |
| **Fit tank to view** | Reshapes the tank to the 2D view's shape, keeping its area. |

On a narrow window the ribbon wraps onto a second row.

Very large tanks run more slowly. If the computer cannot keep up, the
simulation slows down rather than freezing.

## 5. Adding objects

Pick a tool in the tools panel, in the **Create** menu, or with its key (see
the table below). Then:

- **Objects you place** (point, line source, linear array, headlight, laser,
  receiver, receiver array, line, parabola, box, circle, lens): click in the
  tank. The object appears with its pivot where you clicked and is selected,
  and the tool switches back to **Select / move**.
- **Objects you draw** (sources and receivers on a curve, freehand obstacles,
  Doppler paths): draw the curve (see [Drawing curves](#drawing-curves)
  below). When you finish, the new object is selected and the tool switches
  back to Select.
- To make several objects with the same tool, hold <kbd>Shift</kbd> while
  clicking or drawing: the tool stays active.

Obstacles are created with the material chosen in the **Material** menu above
the obstacle tools, or in **Create › Obstacles › Material**: Reflective,
Opaque (absorbing), Refractive or Partly reflective. Picking the **Lens** tool
sets it to Refractive.

Every source, detector and obstacle works in every workspace. Each
workspace's own features stay in it: paths (and moving objects) only in
Doppler; the beam pattern viewport, the beam pattern on the tank, the
far-field marks and the sources' *Far-field label* setting only in Far
field. Elsewhere their menu items are greyed out. There, plain <kbd>L</kbd> and <kbd>C</kbd> draw
paths, so the Line and Circle obstacles use <kbd>Shift</kbd>+<kbd>L</kbd> and
<kbd>Shift</kbd>+<kbd>C</kbd>. Each tool's tooltip shows its key for the
current workspace.

You can add any number of objects.

| Tool | Key | Kind |
|---|---|---|
| Select / move | <kbd>V</kbd> | Editing |
| Box select | <kbd>M</kbd> | Editing |
| Lasso select | <kbd>O</kbd> | Editing |
| Delete | <kbd>D</kbd> | Editing |
| Point | <kbd>P</kbd> | Source |
| Line (plane wave) | <kbd>W</kbd> | Source |
| Linear array | <kbd>A</kbd> | Source |
| Parabolic headlight | <kbd>H</kbd> | Source |
| Laser | <kbd>K</kbd> | Source |
| Sources on a curve | <kbd>I</kbd> | Source (drawn) |
| Receiver | <kbd>R</kbd> | Detector |
| Receiver array | <kbd>Y</kbd> | Detector |
| Receivers on a curve | <kbd>T</kbd> | Detector (drawn) |
| Line | <kbd>L</kbd> (Doppler: <kbd>Shift</kbd>+<kbd>L</kbd>) | Obstacle |
| Parabola | <kbd>B</kbd> | Obstacle |
| Box | <kbd>X</kbd> | Obstacle |
| Circle | <kbd>C</kbd> (Doppler: <kbd>Shift</kbd>+<kbd>C</kbd>) | Obstacle |
| Lens | <kbd>N</kbd> | Obstacle |
| Freehand | <kbd>U</kbd> | Obstacle (drawn) |
| Path: line, circle, pen, free draw | <kbd>L</kbd> <kbd>C</kbd> <kbd>G</kbd> <kbd>F</kbd> | Doppler path (drawn) |

Names are given automatically: sources S1, S2, …; receivers R1, R2, …;
obstacles by shape (Line 1, Box 1, Freehand 1, …); paths Path 1, Path 2, ….
Each source and receiver gets its own colour, which is used in the tank, in
the 3D view and in its waveform lane.

### Drawing curves

Sources and receivers on a curve are drawn with the shape chosen in the
**Curve** row under *On a curve*. Sources and Detectors each have their own
row: clicking a shape there also picks that group's tool, so the ✒ button
under Sources is the pen for sources and the one under Detectors is the pen
for receivers. The menus offer the same shapes under **Create › Sources › On
a curve ›** and **Create › Detectors › On a curve ›**. The two rows share
one shape choice.

| Shape | How to draw |
|---|---|
| Line | Press at the start, drag to the end, release. |
| Circle | Press at the centre, drag out to the radius. The curve starts on the right of the circle and runs clockwise. |
| Pen | Click to add a corner point; press and drag to add a smooth point (dragging pulls out its curve handles, both sides together). Click the first point (once there are at least three) to close the curve; double-click or <kbd>Enter</kbd> to finish an open one. <kbd>Backspace</kbd> removes the last point; <kbd>Esc</kbd> or right-click cancels. |
| Free draw | Press and drag; the stroke is smoothed slightly when you let go. |

Doppler paths use the same four shapes, each with its own tool. A freehand
obstacle is always drawn freehand.

A hint above the bottom of the tank explains the active drawing tool, a dashed
preview follows the pointer, and the pen's first point is drawn larger.

**Snapping while drawing.** With **Snap to grid** on, a small diamond shows
where the next point will go, and line ends, circle centres and radii, pen
points, and the start and end of freehand strokes all land on the grid. The
middle of a freehand stroke follows the pointer. Hold <kbd>Alt</kbd> to draw
freely; without snapping, a small cross marks the pointer.

## 6. Selecting and editing objects

### Selecting

- Click an object in the tank (with the Select tool), or click its row in the
  **Objects** list on the right.
- Hovering over an object highlights it.
- <kbd>Esc</kbd> deselects and returns to the Select tool.
- **Edit › Select all** (<kbd>Ctrl</kbd>+<kbd>A</kbd>) selects every object
  in the workspace.

### Selecting several objects

| Way | How |
|---|---|
| <kbd>Shift</kbd>+click | With the Select tool, Shift+click objects in the tank (or rows in the Objects list) to add them to the selection or take them out. |
| **Box select** (<kbd>M</kbd>) | Drag a rectangle. Every object whose pivot lies inside it is selected. |
| **Lasso select** (<kbd>O</kbd>) | Draw a loop around objects. Every object whose pivot lies inside it is selected. |

With Box or Lasso select, hold <kbd>Shift</kbd> as you start dragging to add
to the current selection instead of replacing it. Every selected object is
highlighted, and its waveform lane is shaded.

With several objects selected:

- drag any of them (Select tool) to move them all together; snapping applies to
  the one you drag, and the rest keep their places relative to it;
- <kbd>Delete</kbd> deletes them all, and <kbd>Ctrl</kbd>+<kbd>D</kbd>
  duplicates them all (the copies become the selection);
- <kbd>Q</kbd>/<kbd>E</kbd> rotate each one about its own pivot;
- the Properties panel shows how many are selected, with **Duplicate all** and
  **Delete all** buttons. Click a single object to edit its settings.

### The Delete tool

With the **Delete** tool (<kbd>D</kbd>), click an object to delete it, or hold
the button down and drag across several to delete each one you pass over. The
object under the pointer is highlighted in the accent colour first.

### Moving

- Drag the object. Its **pivot** (see below) follows the pointer.
- With **Snap to grid** on, the pivot lands on grid points; hold
  <kbd>Alt</kbd> while dragging to move freely.
- Objects cannot be moved outside the tank.

The **pivot** is the point an object moves and rotates about. It is marked with
a crosshair on the selected object:

| Object | Pivot |
|---|---|
| Point source, receiver | The marker itself |
| Line source, linear array, receiver array, line, box, circle, lens | The centre |
| Parabolic headlight | The focus (where the point source sits) |
| Parabola | The vertex (the bottom of the curve) |
| Laser | The middle of the emitting face |
| Sources or receivers on a curve | The start of the curve |
| Freehand obstacle, Doppler path | The centre of the drawing (a circle's centre) |

### Handles

The selected object shows handles:

- **White squares** resize: line ends, array and line-source ends, box corner,
  circle radius, lens aperture and thickness, parabola aperture and focus,
  headlight aperture and focus, laser beam width and focus, and the points of
  drawn curves (see below).
- **The round accent dot** (in the theme's accent colour) rotates.
  A dashed line joins it to the pivot.
- Dragging the end of a line or of an array changes both its length and its
  direction.
- With **Snap rotation** on, any handle that changes the angle snaps it to the
  interval; hold <kbd>Alt</kbd> to rotate freely.

Handles on drawn curves:

| Shape | Handles |
|---|---|
| Line | Both end points (on a curve array the start is the pivot, so only the end has a handle). |
| Circle | The radius: on the right of a path's circle, or on the far side from the start for a curve array. |
| Pen | Each point (white square), and each smooth point's curve handles (small dots joined to the point). The two handles of a point stay mirrored, so the curve stays smooth. |
| Free draw | None: move or rotate the whole curve. |

### Rotating with keys

<kbd>Q</kbd> rotates the selected object anticlockwise and <kbd>E</kbd>
clockwise, by 5° (or by the snap interval when **Snap rotation** is on).
Point sources and receivers have no direction and do not rotate.

### The Properties panel

The Properties panel shows every setting of the selected object:

- **Name**: click the name at the top and type to rename the object.
- **Settings**: each numeric setting has a slider and a number box. Values
  typed into the box apply as you type when they are valid; when you press
  <kbd>Enter</kbd> or leave the box, out-of-range values are clamped to the
  allowed range. Choices (such as material or waveform) are menus.
- Some settings appear only when relevant (for example *Repeat every* only for
  pulsed and chirped sources, *Refr. index* only for refractive obstacles,
  *Reflectivity* only for partly reflective ones, *Focus at* only for a
  focused laser).
- Size limits grow with the tank.
- **Position**: the pivot's position in mm, measured from the tank's top-left
  corner (y grows downwards).
- **Duplicate** and **Delete** buttons.
- For sources, the open-water wavelength of each tone (λ ≈ … mm), and a
  warning when it is too short for the grid ([section 7](#high-frequencies-and-the-grid)).

### Duplicating and deleting

- **Duplicate**: <kbd>Ctrl</kbd>+<kbd>D</kbd> (<kbd>Cmd</kbd>+<kbd>D</kbd> on a
  Mac), **Edit › Duplicate selection**, or the Duplicate button. The copy
  appears 15 mm down and to the right (snapped to the grid if snapping is on)
  and gets the next free name. Its tones are independent of the original's.
- **Delete**: <kbd>Delete</kbd> or <kbd>Backspace</kbd>, **Edit › Delete
  selection**, the Delete button, the × in the Objects list, the Delete tool,
  or right-click the object in the tank (this works with any tool).

### The Objects list

Lists every object in the current workspace with its icon, colour, name and
type (or material for obstacles; "Path · Tx", "Path · Rx" or "Path ·
obstacle" for paths that carry something). Click a row to select it,
Shift+click to add it to the selection, click × to delete it.

## 7. Sources

Every source has these settings:

| Setting | Range | Meaning |
|---|---|---|
| Frequency | 3–100 Hz | The main frequency (a chirp's start frequency). At the default wave speed (300 mm/s), 15 Hz gives a 20 mm wavelength. |
| Amplitude | 0–3 | Drive strength. 0 silences the main tone. |
| Phase | −180° to 180° | Phase offset of the main tone. Equal-frequency sources stay in step with each other, so phase sets their relative timing. |
| Waveform | Continuous sine / Pulse / Chirp (sweep) | See below. |
| Pulses / Sweeps | Automatic (repeat) / Manual (trigger) | Pulse and chirp (called *Sweeps* for a chirp). *Automatic*: one every *Repeat every* seconds. *Manual*: nothing until you click **Send pulse** (or **Send chirp**). |
| Sweep to | 3–100 Hz | Chirp only: the frequency at the end of the sweep. |
| Sweep time | 0.05–5 s | Chirp only: how long one sweep takes. |
| Repeat every | 0.1–6 s | Automatic pulses and chirps: time from the start of one pulse or sweep to the next (a chirp never repeats faster than its sweep time). |
| Rotation | −180° to 180° | Direction (not for point sources). |
| Far-field label | on / off | Shown in the Far-field workspace, or while a beam pattern is shown. Off hides the writing on this source's far-field circle; the circle stays ([section 16](#where-the-far-field-starts)). On by default. Changing it does not restart the beam pattern's average. |
| Tones (FDM) | up to 8 extra | See [section 8](#8-multiple-frequencies-fdm). |

Waveforms:

- **Continuous sine** ramps up smoothly over two periods, then runs steadily.
- **Pulse** sends a short burst (a few cycles under a smooth envelope).
  With *Pulses: Automatic* it repeats every *Repeat every* seconds. With
  *Pulses: Manual* the source stays silent, and the **Send pulse** button
  (in place of *Repeat every*) sends one burst each time you click it,
  starting at once. Click again before a burst has finished and the two
  overlap. If time is paused, the pulse leaves when you press Play. Reset
  waves forgets pulses that were sent; the Manual setting itself is saved
  with the scene. Every pulse source works this way, including arrays,
  curve arrays and sources carried on Doppler paths: each element fires
  with its own steering delay.
- **Chirp (sweep)** sweeps the frequency steadily from *Frequency* to *Sweep
  to* over the *Sweep time*, with smooth fades at both ends, then stays quiet
  until the next sweep. With *Sweeps: Manual* it works like a manual pulse:
  silent until you click **Send chirp**, then one sweep per click (clicks
  during a sweep overlap it). A chirp uses only the main tone: extra tones are silent
  while the waveform is a chirp. The wavelength line shows the start and end
  wavelengths. On a one-sided line source or a laser, the back strip is set
  for the start frequency, so later in the sweep a little more leaks
  backwards.

Sources are "soft": they add energy to the water without blocking it, so waves
pass through a source without scattering.

### High frequencies and the grid

The water is simulated on a 1 mm grid, so a wave needs several cells per
wavelength to travel properly. The wavelength is the wave speed divided by the
frequency (300 / *f* mm at the default speed). Below the selected source's
wavelength line, a warning appears when any of its tones (or a chirp's start
or end) is shorter than 6 mm:

- below 6 mm, the wave travels measurably too slowly, and faster diagonally
  than along the grid;
- at about 3 mm it barely leaves the source at all (at the default speed, that
  is 100 Hz).

To use high frequencies, raise the **Wave speed** in the ribbon: at 600 mm/s
everything up to 100 Hz stays sharp. The wave speed's tooltip shows the
highest sharp frequency.

### Point

A small circular source that sends rings in every direction. Its marker pulses
gently while it runs.

### Line (plane wave)

A straight driven strip that sends parallel (plane) wavefronts. An arrow shows
which way it emits.

| Setting | Options | Meaning |
|---|---|---|
| Emits | One side (plane wave) / Both sides | *One side* sends a plane wave forward only, with about 1% leaking backwards. *Both sides* sends it both ways, like a vibrating bar. |
| Span | Custom length / Whole tank | *Whole tank* stretches the line across the full tank, so the wavefront has no ends. |
| Length | 4 mm up to 1.5 × the tank's larger side | Length of a custom line. Its ends are softened to reduce edge diffraction. |

Handles: drag either end to change length and direction (custom length), or
the rotate dot.

### Linear array

A row of point emitters, evenly spaced, that can steer its beam.

| Setting | Range | Meaning |
|---|---|---|
| Length | 2 mm up to 1.5 × the tank's larger side | Distance from the first element to the last. |
| Elements | 1–150 | Number of point emitters. |
| Steering | −70° to 70° | Beam direction relative to straight ahead. Steering uses time delays across the array, so it works for pulses too. |

The arrow shows the steered direction. The array radiates both forwards and
backwards (it has no baffle). Dense arrays behave like a continuous line: the
drive per element is scaled down with spacing.

### Parabolic headlight

A point source at the focus of a reflective parabolic shell, like a car
headlight. It sends a nearly parallel beam out of the open side.

| Setting | Range | Meaning |
|---|---|---|
| Focal length | 3–60 mm | Distance from the reflector's vertex to the source. |
| Aperture | 10 mm up to 0.8 × the tank's larger side | Width of the reflector's opening. |

Handles: the rim handle (aperture), the vertex handle at the back of the
reflector (focal length), and the rotate dot.

### Laser

A narrow coherent beam with a smooth (Gaussian) profile across it, emitted
forwards from a housing. The bright bar on the housing's face shows the beam
width.

| Setting | Range / options | Meaning |
|---|---|---|
| Beam width | 6 mm up to 0.8 × the tank's larger side | The beam's diameter (where its intensity falls to 1/e², about 13.5%, of the centre). |
| Beam | Collimated / Focused | *Collimated* starts with flat wavefronts. *Focused* curves them so the beam converges. |
| Focus at | 10 mm up to 1.5 × the tank's larger side | Distance in front of the face where a focused beam converges. A dashed outline and a × mark the focus. |

The default frequency is 30 Hz and the default width 50 mm.

Handles: the two ends of the emitting face set the width; the focus handle
(focused beam only) sets the focus distance; the rotate dot sits behind the
housing.

What to expect: a real laser stays thin because it is thousands of wavelengths
wide. Here the wavelength is a few millimetres to 100 mm, so the beam spreads
as it travels, the way a real Gaussian beam would at this scale. A higher
frequency and a wider beam keep it narrower. A focused beam's narrowest point
sits a little short of the set focus; that is real physics too (focal shift).

### Sources on a curve

A set of point sources spread evenly along a curve you draw: a straight row, a
ring, an arc drawn with the pen, or any freehand shape. Each element is a full
point source; together they form an array, like the antennas of a phased
array. The curve is drawn thin, with a dot at every element. The pivot is the
start of the curve.

| Setting | Range / options | Meaning |
|---|---|---|
| Sources | 1–64 | Number of elements, spaced equally along the curve by arc length (on a closed curve, such as a circle, the last one does not repeat the first). |
| Phasing | All in step / Steer the beam | *All in step*: every element sends the same signal at the same time. *Steer the beam*: each element is delayed by its distance along the steering direction divided by the wave speed, so their wavefronts line up travelling that way. |
| Steer to | −180° to 180° | Steering direction, measured like Rotation (0° = right before rotating, positive turns clockwise on screen). An arrow from the middle element shows it. Rotating the array rotates the direction with it. |
| Radius | 3 mm up to half the tank's larger side | Circle curves only. |
| Rotation | −180° to 180° | Turns the whole curve about its start. |

Plus every source setting above (frequency, waveform including chirp, tones).
Steering uses time delays, so it works for pulses and chirps too. A straight
row of point sources radiates equally to both sides, so steering to 30° also
makes a mirror lobe at 150°.

## 8. Multiple frequencies (FDM)

Any source can send several frequencies at once (frequency-division
multiplexing). Its main frequency, amplitude and phase are tone 1.

- Click **Add tone** in the source's Properties panel to add another tone (up
  to 8 extra, 9 in total). A new tone starts 5 Hz above the highest so far
  (or below the lowest, if that would pass 100 Hz) with the main amplitude.
- Each tone row has its own **frequency** (3–100 Hz), **amplitude** (0–3) and
  **phase** (−180° to 180°). Click × on a row to remove that tone.
- The source sends the sum of all its tones. Its waveform lane shows that sum.
- The wavelength line lists every tone's wavelength.
- In pulse mode, every tone gets its own burst, all centred together, so the
  pulse becomes a multi-tone burst.
- One-sided line sources and lasers stay one-sided for every tone.
- With the Chirp waveform, only the main tone sounds.

## 9. Detectors

Receivers measure the water's surface height. They never disturb the waves.

### Receiver

A single probe, shown as a ring with crosshairs. Its waveform lane shows the
surface height at its position.

### Receiver array

A line of probes (elements) along its length, shown as a bar with a ring at
each element. Element 1 is the filled ring.

| Setting | Range / options | Meaning |
|---|---|---|
| Length | 4 mm up to 1.5 × the tank's larger side | Distance from the first element to the last. |
| Elements | 2–64 | Number of probes. |
| Waveforms | Stacked traces / Image (element × time) | How its lane shows the elements (see [section 14](#14-the-waveform-panel)). |
| Rotation | −180° to 180° | Direction of the line. |

Handles: drag either end to change length and direction, or the rotate dot.

### Receivers on a curve

Receivers spread evenly along a curve you draw, like sources on a curve:
drawn as a thin curve with a ring at every element (element 1, at the start,
is filled). A ring of receivers around a source samples its radiation in every
direction, which is how the Far-field presets show a beam.

| Setting | Range / options | Meaning |
|---|---|---|
| Receivers | 1–64 | Number of probes along the curve. |
| Waveforms | Stacked traces / Image (element × time) | As for the receiver array. |
| Radius | 3 mm up to half the tank's larger side | Circle curves only. |
| Rotation | −180° to 180° | Turns the curve about its start. |

## 10. Obstacles

### Materials

| Material | Behaviour | How it looks |
|---|---|---|
| Reflective | A hard wall: waves bounce off it. | Solid |
| Opaque (absorbing) | Soaks waves up: they enter without bouncing and die out inside. Reflects only about 1–3%, and even an 8 mm wall passes nothing. | Hatched |
| Refractive | Water of a different depth: waves slow down by the refractive index *n* and bend at its boundary. | Tinted, labelled with *n* |
| Partly reflective | Reflects the set fraction of the wave (*Reflectivity*, 0–99% of the amplitude) at every frequency. At 0% a wall is invisible to the waves (a solid still absorbs). Walls (line, parabola, open freehand) let the rest through, like a mesh or perforated barrier. Solids (box, circle, lens, filled freehand) absorb the rest. | See-through, dashed outline, labelled R = …% when selected |

Every obstacle has a **Material** menu, refractive ones a **Refr. index**
(0.75–3; above 1 is slower, below 1 faster), and partly reflective ones a
**Reflectivity**. Every shape except the circle has a **Rotation**. When
obstacles overlap, the one added later wins.

About partly reflective obstacles:

- The reflectivity is the fraction of the wave's amplitude that comes back
  (50% amplitude is 25% of the energy).
- A partly reflective wall acts as a thin screen along its centre line,
  whatever thickness it is drawn with: it reflects the set fraction and
  passes 100% minus that (so at 50% it also absorbs half the energy).
  Measured within 1% straight on, at 15 and 30 Hz, and within about 4% when
  the wall is tilted to the grid.
- A partly reflective solid has a reflecting skin over an absorbing inside:
  it reflects the set fraction (measured within 1%) and nothing gets through.

### Shapes

| Shape | Settings | Handles |
|---|---|---|
| Line | Length (4 mm up to 1.5 × the larger tank side), Thickness (2–30 mm) | Both ends (length and direction), no separate rotate dot |
| Parabola | Focal length (3 mm up to half the larger side), Aperture (6 mm up to 1.5 ×), Thickness (2–20 mm) | Aperture (rim), focus (marked on the axis), rotate |
| Box | Width, Height (4 mm up to 1.5 × the larger side) | Corner (width and height together), rotate |
| Circle | Radius (3 mm up to half the larger side) | Radius |
| Lens | Aperture (10 mm up to 1.5 ×), Thickness (2 mm up to half the larger side) | Aperture, thickness, rotate |
| Freehand | Thickness (2–30 mm); for a closed shape, Shape: Filled (solid) / Outline (wall) | Rotate |

A lens is biconvex: the overlap of two circles. As a refractive obstacle with
*n* > 1 it focuses plane waves; a reflective parabola also focuses them, at its
focus.

A **freehand** obstacle is drawn with the Freehand tool (<kbd>U</kbd>): press
and drag. It is a wall along your stroke. If the stroke ends near where it
started, it closes into a shape, which is filled (a solid) unless you choose
*Outline*. Any material works: a filled refractive blob makes an odd-shaped
lens, a partly reflective outline a mesh enclosure.

In the Doppler workspace, a path can also carry an obstacle, which then moves
([section 15](#15-the-doppler-workspace)).

## 11. The tank

The tank is measured in millimetres; one simulation cell is 1 mm.

- **Size**: type the width and height in the ribbon's tank size boxes (from
  120 × 80 mm up to 1000 × 800 mm) and press <kbd>Enter</kbd>.
- **Drag to resize**: in Select mode, drag the grips just outside the tank's
  right edge, bottom edge or bottom-right corner. A dashed outline and the new
  size show while you drag.
- **Fit tank to view** (ribbon): reshapes the tank to match the 2D view's
  shape, keeping its area.
- Resizing keeps the top-left corner fixed. Water in the overlapping region is
  kept, and objects that would end up outside are pulled back to the edge.
- **Edges** (ribbon): absorbing or reflective, see [section 4](#4-the-ribbon).
- A 50 mm scale bar sits in the 2D view's bottom-left corner.

### Wave speed

**Wave speed** (ribbon) sets how fast waves travel in open water: 50 to 1000
mm/s, default 300 mm/s (about a real shallow ripple tank). Drag the slider or
type a value and press <kbd>Enter</kbd>.

- It applies to every workspace and is saved with the page.
- Changing it restarts the waves (the objects stay).
- Every wavelength changes with it: the wavelength is the wave speed divided by
  the frequency. Refractive materials still slow the wave by their index.
- Higher speeds let higher frequencies stay sharp: a wave needs about 6 mm per
  wavelength on the 1 mm grid. The control's tooltip shows the highest sharp
  frequency and the top speed for moving paths.
- In the Doppler workspace, the Mach number is the path speed divided by the
  wave speed, and paths can move at up to twice the wave speed (Mach 2).
- A higher wave speed means more simulation steps per simulated second
  (twice the wave speed: 600 steps per second at 300 mm/s). Playback at 1×
  may then run slower than real time, especially in a big tank; the clock
  always shows simulated time.

## 12. Grid and snapping

The grid controls are in the ribbon; **View › Gridlines** also shows or hides
the gridlines.

| Control | Default | What it does |
|---|---|---|
| Gridlines | On | Shows or hides the gridlines. Snapping works either way. |
| Gridline opacity | 25% | How strongly the gridlines show. Every fifth line is stronger. When zoomed far out, lines closer than 5 px are left out. |
| Grid spacing | 10 mm | Distance between gridlines (2–200 mm), measured from the tank's top-left corner. |
| Snap to grid | Off | When placing, dragging or duplicating an object, its pivot lands on the nearest grid point; drawn points snap too ([section 5](#drawing-curves)). |
| Snap rotation | Off, 15° | Rounds angles to the interval (0.5–180°) for rotate handles, angle-changing end handles, the Rotation slider and <kbd>Q</kbd>/<kbd>E</kbd>. The interval box is active only while it is on. |

- Hold <kbd>Alt</kbd> while placing, dragging or drawing to ignore both snaps
  for that action.
- A value typed into the Rotation number box is used exactly, even with
  rotation snap on.
- Resizing with handles does not snap.
- Gridlines show in the 2D views only.

## 13. Views and viewports

Switch the main view with **View › 2D top / 3D / Split** or the keys
<kbd>1</kbd>, <kbd>2</kbd>, <kbd>3</kbd>.

### 2D top view

An overhead, true-to-scale view. Peaks, still water and troughs are drawn in
the three wave colours. Objects are drawn on top, with names next to sources
and receivers.

| Action | How |
|---|---|
| Zoom | Mouse wheel (zooms about the pointer), trackpad pinch, the **−** / **+** buttons, <kbd>+</kbd> / <kbd>-</kbd>, or **View › Zoom in / Zoom out**. The zoom level shows between the buttons. |
| Pan | Drag empty water while zoomed in, or middle-drag at any time. |
| Fit | **Fit** button, <kbd>0</kbd>, **View › Fit tank in view**, or double-click empty water (Select tool). |

All editing (placing, drawing, moving, handles, tank grips) happens in 2D
views.

### 3D view

The water as a lit height field, with tall posts marking sources and
receivers (posts along line sources, arrays and receiver arrays, and at every
element of curve arrays). Obstacles are shaded by material; moving obstacles
move in 3D too.

| Action | How |
|---|---|
| Orbit | Drag |
| Pan | Right-drag, middle-drag, or <kbd>Shift</kbd>+drag |
| Zoom | Mouse wheel |
| Reset camera | Double-click |

### Split

The 2D view and the 3D view side by side. Both stay live.

### Extra viewports

**View › Add viewport ›** adds a pane beside the main view (at most two):

- **2D view**: another top view with its own zoom and pan. Everything you can
  do in the main 2D view works here too (placing, drawing, moving, handles),
  so you can keep a zoomed-in view of one detail next to the whole tank. Its
  **Fit** button fits the tank to it.
- **Beam pattern** (Far-field workspace only): the far-field beam pattern of
  the sources ([section 16](#16-the-far-field-workspace)), as a polar plot.

Each extra viewport has a title bar with its controls and a **×** to close it;
**View › Close extra viewports** closes them all. Each workspace has its own
extra viewports: switching workspace puts away this one's and brings back the
other's (a 2D viewport comes back fitted to the tank). They are kept when you
reload.

### Beam pattern on the tank

**View › Beam pattern on the tank** draws the far-field pattern (in dB, out to
−40 dB) as a curve around the selected source, or the first source if none is
selected, with dashed rings at 0 and −20 dB. The pattern is the far field's
shape, drawn at the source for comparison with the waves in the tank. It is
available only in the Far-field workspace (greyed out elsewhere).

## 14. The waveform panel

The bottom panel records every source and receiver as a scrolling trace, newest
on the right, with time marks along the bottom.

- **Source lanes** show the drive signal (the sum of all its tones). A curve
  array's lane shows the signal before steering delays.
- **Receiver lanes** show the measured surface height.
- Each lane's left margin shows the object's name (in its colour), its kind
  and its peak value; the current vertical range (±…) is shown at the top-left
  of the plot.

| Control | Options | What it does |
|---|---|---|
| Range | Auto, each lane / Auto, shared / Fixed ± | Vertical scale of receiver lanes. *Each lane* scales every lane to its own signal. *Shared* uses one scale for all receivers, so their amplitudes compare directly. *Fixed* uses the value typed in the box next to it (values outside are clipped). Source lanes always scale automatically. |
| Span | 0.25, 0.5, 1, 2, 4, 6 s | How much time the panel shows. |

A **receiver array** and **receivers on a curve** get a taller lane, with
element numbers in the right margin:

- **Stacked traces**: one small trace per element, top to bottom (a "wiggle
  plot"). The time shift between traces shows a wavefront's tilt.
- **Image (element × time)**: each element is a row coloured by height in the
  wave colours. Interference fringes, wavefront tilt and, for a ring of
  receivers, the directions a beam points show at a glance.

Resize the panel by dragging its top edge. Collapse it with its chevron,
<kbd>\</kbd> or **View › Waveform panel**.

## 15. The Doppler workspace

The Doppler workspace (the Doppler Zone) is for things that move. You draw
paths, and a path can carry a point source (Tx), a point receiver (Rx) or an
obstacle that travels along it. A moving source squeezes the waves ahead of it
and stretches them behind (the Doppler effect); a moving receiver meets the
waves faster or slower than they arrive; a moving mirror shifts the echo
twice. Faster than the waves (above the wave speed, 300 mm/s by default), a
source leaves a V-shaped wake: a Mach cone. Every source, detector and
obstacle works here too, staying still unless a path carries it.

Choose **Workspace › Doppler** to switch. The first time, it opens with the
*Passing source* preset. Its objects and tank size are kept separately from
the other workspaces', and switching back and forth keeps them as they were
(the waves restart).

### Path tools

| Tool | Key | What it does |
|---|---|---|
| Line | <kbd>L</kbd> | Draw a straight path. |
| Circle | <kbd>C</kbd> | Draw a circular path (starts on the right, runs clockwise). |
| Pen | <kbd>G</kbd> | Draw a curved path from points. |
| Free draw | <kbd>F</kbd> | Draw a freehand path. |

They are in the tools panel's **Paths** group and in **Create › Paths**. How
to draw each shape, and how snapping works while drawing, is in
[Drawing curves](#drawing-curves).

### Paths in the tank

A path is drawn as a line in the colour of what it carries (dashed while it
carries nothing), with arrows showing the direction of travel and a small ring
where travel starts. The moving source (a dot with a ring), receiver (a ring
with crosshairs) or obstacle is shown at its current position, with the path's
name.

Edit a selected path by dragging its handles ([section 6](#handles)). Drag a
path's line to move the whole path. <kbd>Q</kbd>/<kbd>E</kbd> and the
**Rotation** setting rotate it about its pivot (the centre of the drawing).

### Path settings

Select a path to see its settings in the Properties panel:

| Setting | Options / range | Meaning |
|---|---|---|
| Carries | Nothing (path only) / Point source (Tx) / Point receiver (Rx) / Obstacle (moving) | What moves along the path. A path that carries a source or receiver takes the next colour of that kind and gets a waveform lane. |
| Frequency, Amplitude, Phase, Waveform, Tones (FDM) | as for sources | Shown when the path carries a source ([sections 7](#7-sources) and [8](#8-multiple-frequencies-fdm)). |
| Obstacle | Line (across the path) / Box / Circle | Shown when the path carries an obstacle. A line stands across the direction of travel (a moving mirror or piston); a box is lined up with it. |
| Length, Thickness / Length, Width / Radius | mm | The carried obstacle's size (line / box / circle). |
| Material, Refr. index, Reflectivity | as for obstacles | The carried obstacle's material ([section 10](#10-obstacles)). |
| Velocity | Constant velocity / Acceleration | How the speed behaves along the path. |
| Speed | 0 to twice the wave speed (0–600 mm/s by default) | With constant velocity, the speed. With acceleration, the speed at the start of each pass. The wave speed itself (300 mm/s by default) is Mach 1. |
| Acceleration | −1000 to 1000 mm/s² | Shown with *Acceleration*. Positive speeds the carrier up during each pass, negative slows it down. The speed never goes above twice the wave speed. |
| Replay | Sweep / Oscillate | *Sweep*: travel from the start to the end, then jump back to the start and go again (a closed path, such as a circle, simply keeps going round). *Oscillate*: travel to the end, turn round, travel back, and so on. |
| Direction | Forward / Reverse | *Reverse* travels the path from its end to its start. |
| Radius | 3 mm up to half the tank's larger side | Circle paths only. |
| Rotation | −180° to 180° | Turns the whole path about its pivot. |

Below the settings, a line shows the path's length and, while it carries
something, its current speed and Mach number (speed ÷ wave speed), updated as
it moves.

Every pass starts at the set **Speed**. With **Acceleration**, the speed then
changes steadily during the pass: speeding up (positive) or slowing down
(negative). If a slowing carrier comes to rest before the end, its pass ends
there: with *Sweep* it jumps back to the start, with *Oscillate* it turns round.

Moving sources, receivers and obstacles go back to the start of their paths
when you press **Reset waves**, and pause with the simulation.

### Doppler presets

Speeds in these presets are set as Mach numbers, so they mean the same at any
wave speed; the values below are for the default 300 mm/s.

| Preset | What it shows |
|---|---|
| Passing source | A 20 Hz source sweeping along a line at 120 mm/s (Mach 0.4). The receiver ahead (R1) hears about 33 Hz, the one behind (R2) about 14 Hz. |
| Supersonic source (Mach cone) | A 15 Hz source at 450 mm/s (Mach 1.5): the wavefronts pile up into a V-shaped cone. |
| Circling source | A 15 Hz source going round a circle at 150 mm/s, with a receiver outside: the pitch it hears rises and falls once per lap. |
| Moving receiver | A stationary 20 Hz source; a receiver oscillates towards and away from it at 150 mm/s and hears 30 Hz and 10 Hz in turn. |
| Accelerating source | A source that starts at 20 mm/s and speeds up at 150 mm/s² along each pass; the pitch ahead keeps rising. |
| Moving source behind a slit | A 15 Hz source oscillating up and down behind a wall with a 16 mm slit. The slit passes on what reaches it, so R1 beyond the wall hears the pitch swing between about 12 and 19 Hz as the source moves towards and away from the slit. |
| Moving mirror | A 220 mm wall carried back and forth at 60 mm/s (Mach 0.2) in front of a still 15 Hz source. The echo is shifted twice: about 22.5 Hz while the mirror approaches, 10 Hz while it recedes. |
| Empty tank (keep size) | Removes everything, keeps the tank size. |

### What to expect

- For a source moving at speed *v* straight towards a receiver, the receiver
  hears *f* / (1 − *v*/*c*); moving away, *f* / (1 + *v*/*c*), where *c* is
  the wave speed. For a receiver moving towards a still source, *f* (1 + *v*/*c*);
  away, *f* (1 − *v*/*c*). Checked in the simulator to within 1% at Mach 0.2
  and 0.4.
- A mirror moving towards a still source at speed *v* returns
  *f* (1 + *v*/*c*) / (1 − *v*/*c*). Measured 22.56 Hz for 15 Hz at Mach 0.2
  (theory 22.50).
- The squeezed waves ahead of a fast source have a short wavelength,
  (*c* − *v*) / *f*. Below about 8 mm the grid starts to slow them (see
  [section 22](#22-units-limits-and-what-the-physics-does)): at Mach 0.6 and
  20 Hz the wave ahead measures about 53 Hz instead of 50. Use a lower
  frequency for fast sources.
- When a sweeping carrier jumps from the end back to the start, the source
  restarts in a new place, so the waves show a break there. *Oscillate* and
  closed paths move smoothly.
- A moving obstacle covers whole grid cells, so it moves in 1 mm steps, which
  can add faint short ripples around a fast one. Its speed limit is the same
  as for any carrier (twice the wave speed).

## 16. The Far-field workspace

An antenna or array is judged by its **beam pattern**: how strongly it
radiates in each direction, far away. Close to a source of width *D*, the
waves from its different parts have not yet sorted themselves out (the near
field); the pattern settles only beyond about 2 *D*² / λ (the far field, or
Fraunhofer distance). For most sources that is well outside any tank. The
Far-field workspace is set up to make the far field visible:

- a big tank (900 × 700 mm) with absorbing edges;
- presets with short waves (12 mm) and small apertures, so the far field
  starts inside the tank;
- a **Beam pattern** viewport, opened automatically the first time, that
  works out the true far-field pattern even when it lies outside the tank;
- a dotted rectangle just inside the absorbing edge, labelled "beam pattern
  measured on this line": the beam pattern is worked out from the waves
  crossing it (see *How it works* below);
- a dashed circle where the far field starts, with a small × at its centre
  (see *Where the far field starts* below).

Choose **Workspace › Far field** to switch. The first time, it opens with
the *Phased array* preset. Every source, detector and obstacle works here too;
paths do not (they belong to the Doppler workspace).

### The beam pattern viewport

A polar plot of the far-field pattern, drawn the way the tank is seen from
above: 0° points right, 90° down, −90° up (angles turn clockwise, like the
Rotation setting). The default scale is dB, with rings every 10 dB down to
−40 dB; the title bar can switch it to **Linear**. The line above the plot
gives the frequency, the direction of the strongest lobe and its width
between the −3 dB points, with a dashed line along the peak direction.

| Control | What it does |
|---|---|
| Auto | On (default): the pattern is for the selected source's frequency, or the first source's if none is selected. |
| Hz box | Off Auto: the frequency to analyse (3–100 Hz). Useful with several frequencies at once. |
| dB / Linear | The plot's radial scale. |

**How it works.** Nothing is measured at the far-field distance itself;
that is usually outside the tank. Instead:

1. **Record on a closed line near the edge.** Every wave that leaves the
   tank first crosses the dotted rectangle just inside the absorbing edge.
   At every point of it (and the cells just inside and outside, for the
   slope across it), the simulator keeps a running average of the wave's
   amplitude and phase at the chosen frequency: a complex number *U* per
   point, built up step by step like a lock-in amplifier.
2. **Extend it outward mathematically.** If everything that makes waves is
   inside a closed line, and outside it there is only open water, then the
   wave on the line (its value and slope) fixes the wave everywhere outside,
   out to any distance. This is the Kirchhoff–Helmholtz integral (Huygens'
   principle made exact): each point of the line acts as a small source.
   Very far away its form simplifies to a sum over the line, for each
   direction θ,

   F(θ) = ∑ [ −i k (r̂·n) U − ∂U/∂n ] · e^(−i k r̂·r′) · Δl

   where r̂ is the direction, n the outward normal, r′ the point on the
   line, and k = 2π/λ. The plot shows |F(θ)|, scaled so the peak is 0 dB.

So the pattern is what the tank's contents would radiate into **endless open
water**: the far field of everything inside the rectangle (sources,
reflectors, lenses, walls), as if the tank had no edge. It is not the field
at the receivers, and the 2D tank has cylindrical spreading, so only the
shape (not the 1/√r fall-off) is shown.

- The pattern needs a moment: waves must cross the tank and then be averaged
  over a few periods. Until then the readout says **settling…**. Any change
  (an object moved, a setting changed) starts a new average; the last pattern
  stays on screen meanwhile.
- It needs **absorbing edges**; with reflective edges nothing leaves the tank
  and the viewport says so.
- Sources must be inside the rectangle (that is, not in the absorbing border).
  Anything outside it is not counted.
- The absorbing edge is not perfect: the little it reflects comes back in
  through the rectangle and shows as a faint ripple far down in the pattern
  (around −40 dB and below).
- The line is sampled at least six times per wavelength, and the average
  forgets slowly (over about six periods), so a pattern follows changes
  within a second or two of sim time.
- Checked: a lone point source comes out round to within 0.7 dB; an 8-source
  array spaced λ/2 apart has a main lobe 12.3–12.8° wide (theory 12.7°), and
  steered to −30° points at −29° and is 14.7° wide (theory 14.7°).

**View › Beam pattern on the tank** shows the same pattern around the source
in the 2D view ([section 13](#beam-pattern-on-the-tank)).

The dotted rectangle and the far-field circle show in the Far-field
workspace, and in any workspace while a beam pattern viewport or the beam
pattern on the tank is shown. The rectangle's label ("beam pattern measured
on this line") is written only in the Far-field workspace; elsewhere just
the line is drawn. The rectangle always sits just inside the absorbing edge,
so it follows the tank when you resize it, live while you drag a tank edge.
The viewport's second line is a reminder that its numbers come from that
dotted line.

### Where the far field starts

The dashed circle is drawn for every kind of source:

| Selection | The circle is for | Size *D* |
|---|---|---|
| A source (or a path carrying one) | that source alone | its aperture: a linear array's or line source's length, a laser's width, a headlight's reflector aperture, the span of a curve array's elements |
| Nothing, or something that is not a source | the whole scene | the span of all sources **and obstacles** (a lit reflector or wall radiates too); receivers do not count |

The circle's radius is 2 *D*² / λ, at the beam pattern's frequency. For a
point source, or anything smaller than about λ, that would be smaller than
a wave, so the circle is drawn at 2 λ instead and the label says
"point-like". The label also says when the circle is bigger than the tank
("outside the tank"). The beam pattern viewport still works then: it does
not need the far field to fit.

Each source's **Far-field label** checkbox (in the Properties panel) turns
the circle's writing off for that source. With nothing selected, the scene's
circle is labelled unless every source has its label turned off. The circle
itself always shows, and the "beam pattern measured on this line" label
belongs to the workspace, not to a source.

### Far-field presets

All use a 12 mm wavelength (25 Hz at the default wave speed; the frequency
follows the wave speed), and most have a ring of 36 receivers (in image mode)
around the source, which shows the beam's directions in the waveform panel.

| Preset | What it shows |
|---|---|
| Phased array (8 sources, λ/2 apart) | A straight array of 8 sources 6 mm apart: a main lobe about 13° wide to each side, with sidelobes. |
| Phased array steered to 30° | The same array with steering delays: the beam turns to 30° (and its mirror, 150°). |
| Two sources 2λ apart (grating lobes) | Elements spaced wider than half a wavelength make several equally strong lobes. |
| Ring of 16 sources, steered to 0° | A ring (radius 2λ) of sources steered to the right. |
| Parabolic dish (4λ aperture) | A headlight reflector small enough for its far field to fit in the tank. |
| Chirped array (12 → 8 mm) | The array swept from 25 to 37.5 Hz: the beam narrows as the frequency rises, because the array becomes wider in wavelengths. |
| Multipath: array above a partly reflective wall | The array's beams bounce off a 50% reflecting wall; the direct and reflected waves interfere into a finer lobe pattern. |
| Empty tank (keep size) | Removes everything, keeps the tank size. |

### What to expect

- A straight row of point sources radiates equally to both sides of the row,
  so its pattern has matching lobes at 0° and 180°. Put a reflector behind it,
  or use a headlight or laser, for a one-sided beam.
- Elements more than half a wavelength apart give **grating lobes**: extra
  full-strength beams.
- The beam's width in degrees is roughly 51 × λ / *D* for a uniform aperture
  of width *D*; steering widens it by 1 / cos(steer angle).
- The receivers in the tank sit at a finite distance, so their readings can
  differ from the far-field pattern when they are inside the Fraunhofer
  circle.

## 17. Appearance: themes and colours

Every theme shares one design: square controls, plain sentence-case labels
and the Schibsted Grotesk typeface. They differ in colour.

| Theme | Look |
|---|---|
| Midnight (default) | Dark blue-grey panels, light text, cyan accent; waves cyan (peak), teal (flat), black (trough). |
| White & Red | White panels on a warm stone ground, black text, red accent; waves red (peak), paper-white (flat), dark ink (trough). |
| Black & White | White & Red inverted: black panels, white text, white accent (selected buttons are white with black text); waves white (peak), black (flat), grey (trough). Source and receiver colours are shades of grey. |
| High contrast | Pure black with white text, yellow for anything active or selected, thicker borders and larger text; waves yellow (peak), black (flat), cyan (trough). |
| Custom | Colours you choose (see below). |

In every built-in theme, all text is at least 4.5:1 contrast (High contrast at
least 10:1) and at least 12 px, including the menus, the ribbon's tooltips and
the dialogs.

- Pick a theme in **Preferences › Theme**. Switching theme also switches to
  that theme's wave colours and recolours sources and receivers.
- **Preferences › Colours…** opens the colours dialog:
  - **Peak**, **Flat** and **Trough** set the wave colours (crest, still
    water, trough) for the 2D views, the 3D view and the image lanes;
    **Reset** returns them to the current theme's defaults.
  - With the Custom theme, the dialog also shows the custom theme colours.

### The Custom theme

Choose **Custom** in Preferences › Theme, then open **Preferences ›
Colours…** for its four colour pickers:

| Picker | Sets |
|---|---|
| Background | The ground around the tank. |
| Panel | The panels and bars. |
| Text | Text and outlines. |
| Accent | Active buttons, the selected tool, sliders, handles and highlights. |

Everything else is worked out from these four: secondary text, borders,
selection backgrounds, the colour of text on accent buttons (black or white,
whichever reads better), and the canvas colours. The default wave colours
become accent (peak), panel (flat) and text (trough). Sources and receivers use
a palette suited to a dark or light panel.

Under the pickers, a line shows the contrast of the text, secondary text and
accent text against the panel. If any is below 4.5:1 it turns into a warning,
because text that low is hard to read. **Reset** returns the four colours to
their defaults. The browser remembers your custom colours.

## 18. Panels and layout

- Collapse or expand the tools panel, the Properties panel and the waveform
  panel with their chevron buttons, with <kbd>[</kbd>, <kbd>]</kbd> and
  <kbd>\</kbd>, or in the View menu. A collapsed side panel becomes a thin
  labelled rail; click it to open the panel again.
- Drag the waveform panel's top edge to change its height.
- Drag the inner edge of the tools panel or the Properties panel (the border
  next to the tank; it lights up under the pointer) to make the panel wider or
  narrower. The tools panel goes from 170 to 440 px, the Properties panel from
  240 to 620 px, and the tank always keeps at least 360 px. Double-click the
  edge to go back to the default width.
- The browser remembers which panels are collapsed, the side panels' widths
  and the waveform panel's height.

## 19. Presets

### Built-in presets

Choose **File › Load preset ›** and pick one of the current workspace's
presets (listed first). It replaces everything in this workspace's tank, sets
its own tank size and resets the waves. (**Empty tank** keeps the current
size.) The Doppler presets are listed in [section 15](#doppler-presets), the
Far-field ones in [section 16](#far-field-presets). The Stationary presets:

| Preset | What it shows |
|---|---|
| Double slit | A whole-tank plane wave through two slits; a receiver and a 32-element receiver array (image mode) show the fringes. |
| Two-source interference | Two point sources in step, with two receivers in the interference pattern. |
| Plane-wave refraction (Snell) | A plane wave entering a tilted slab of *n* = 1.6, bending as Snell's law predicts. |
| Parabolic headlight | A headlight's beam, with receivers on and off the axis. |
| Laser through a glass block | A tilted laser beam bending into a slab of *n* = 1.5 and leaving parallel to where it came in, shifted sideways; a receiver array crosses the exit beam. |
| Lens focusing | A plane wave focused by a refractive lens. |
| Parabolic mirror | A plane wave focused by a reflective parabola. |
| Phased array (steered) | A 13-element array steered by 25°; a stacked receiver array shows the tilted wavefront. |
| Obstacle sandbox | A point source with an opaque box, a reflective circle and a refractive block. |
| Multi-tone (FDM) | A three-tone (12, 20, 30 Hz) plane wave through a double slit; each tone makes its own fringe spacing. |
| Empty tank (keep size) | Removes everything, keeps the tank size. |

### Your own presets

**File › Save preset…** (<kbd>Ctrl</kbd>+<kbd>S</kbd>) saves the current
workspace's tank: its size and every object with all its settings. Type a
name, then:

- **Save in this browser**: the preset appears under **File › Load preset ›
  Saved in this browser** whenever you are in the same workspace. Saving with
  a name that already exists in this workspace replaces it.
- **Download file**: saves it as a `.rtpreset.json` file you can keep, share
  or put under version control.

**File › Load preset › From file…** loads a preset file. A preset opens in the
workspace it was saved from (switching to it if needed) and replaces that
workspace's tank. **File › Delete saved preset ›** removes one of this
workspace's browser presets. Presets saved in the browser survive **Restore
defaults** and belong to this browser and address, like the saved page state.

### Restore defaults

**File › Restore defaults…** asks for confirmation, then puts every workspace
back to its first preset and every setting (wave speed, grid, playback, views,
viewports and panels) to its default, and reloads the page. Your theme, custom
colours and saved presets are kept.

## 20. Saved page state

The simulator remembers your work in this browser. About once a second, and
when you close or leave the page, it saves:

- every workspace: every object with all its settings (including tones and
  curve shapes), each tank's size, and which workspace was open;
- playback speed, gain, edges, the wave speed, the wave colours, the grid and
  snap settings, the view, the extra viewports and the beam pattern settings,
  the curve shape, the waveform panel's range and span, and whether it was
  paused;
- separately, the theme, the custom theme colours, the panel layout and your
  saved presets.

When you reload, every tank comes back as you left it, but the waves restart
from still water, moving sources, receivers and obstacles start again from the
beginning of their paths, and the zoom and 3D camera are reset. Saves from
older versions still load (from before the Doppler workspace, into the
Stationary one).

To start over, load a preset, click **Clear tank**, or use **File › Restore
defaults…**. The saved state belongs to this browser and this address: a
different browser, a private window or a different address (for example
`file://` versus `http://localhost`) starts fresh. If the saved data cannot be
read, the simulator falls back to the Double slit preset.

## 21. Keyboard and mouse reference

Keys are ignored while you are typing in a box, a menu is open or a dialog is
showing. **Help › Keyboard shortcuts** (<kbd>?</kbd>) shows this list in the
simulator.

### Keyboard

| Key | Action |
|---|---|
| <kbd>Space</kbd> | Play / pause |
| <kbd>V</kbd> <kbd>M</kbd> <kbd>O</kbd> <kbd>D</kbd> | Select, box select, lasso select, delete tool |
| <kbd>P</kbd> <kbd>W</kbd> <kbd>A</kbd> <kbd>H</kbd> <kbd>K</kbd> <kbd>I</kbd> | Sources: point, line source, linear array, headlight, laser, on a curve |
| <kbd>R</kbd> <kbd>Y</kbd> <kbd>T</kbd> | Detectors: receiver, receiver array, on a curve |
| <kbd>L</kbd> <kbd>B</kbd> <kbd>X</kbd> <kbd>C</kbd> <kbd>N</kbd> <kbd>U</kbd> | Obstacles: line, parabola, box, circle, lens, freehand (Doppler: <kbd>Shift</kbd>+<kbd>L</kbd> and <kbd>Shift</kbd>+<kbd>C</kbd> for line and circle) |
| <kbd>L</kbd> <kbd>C</kbd> <kbd>G</kbd> <kbd>F</kbd> | Doppler paths: line, circle, pen, free draw |
| <kbd>Q</kbd> / <kbd>E</kbd> | Rotate the selected objects anticlockwise / clockwise |
| <kbd>Delete</kbd> / <kbd>Backspace</kbd> | Delete the selected objects (while drawing with the pen: remove the last point) |
| <kbd>Ctrl</kbd>/<kbd>Cmd</kbd>+<kbd>D</kbd> | Duplicate the selected objects |
| <kbd>Ctrl</kbd>/<kbd>Cmd</kbd>+<kbd>A</kbd> | Select every object |
| <kbd>Ctrl</kbd>/<kbd>Cmd</kbd>+<kbd>S</kbd> | Save preset |
| <kbd>Enter</kbd> | Finish a pen curve |
| <kbd>Esc</kbd> | Close a menu or dialog; cancel a drawing; otherwise deselect and return to the Select tool |
| <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> | 2D view, 3D view, split |
| <kbd>+</kbd> / <kbd>-</kbd> / <kbd>0</kbd> | Zoom the 2D view in / out / fit |
| <kbd>[</kbd> <kbd>]</kbd> <kbd>\</kbd> | Toggle the tools, Properties and waveform panels |
| <kbd>?</kbd> | Keyboard shortcuts |

### Mouse in a 2D view

| Action | Result |
|---|---|
| Click (with a placing tool) | Place an object; <kbd>Shift</kbd>+click keeps the tool |
| Drag (with a drawing tool) | Draw a curve: Line, Circle and Free draw shapes, freehand obstacles |
| Click, press-and-drag (Pen shape) | Add corner or smooth points; double-click finishes |
| Click (Select tool) | Select an object; clicking empty water deselects |
| <kbd>Shift</kbd>+click (Select tool) | Add the object to the selection, or take it out |
| Drag an object | Move it, and everything else selected with it (<kbd>Alt</kbd> ignores snapping) |
| Drag (Box select / Lasso select) | Select the objects whose pivots fall inside; <kbd>Shift</kbd> adds |
| Click or drag (Delete tool) | Delete the objects clicked or passed over |
| Drag a white square | Resize |
| Drag the round dot | Rotate (<kbd>Alt</kbd> ignores snapping) |
| Drag a tank-edge grip | Resize the tank |
| Drag a side panel's inner edge | Resize that panel (double-click resets it) |
| Right-click an object | Delete it (while drawing: cancel the drawing) |
| Wheel / pinch | Zoom about the pointer |
| Drag empty water (zoomed in) or middle-drag | Pan |
| Double-click empty water | Fit the view |

### Mouse in the 3D view

| Action | Result |
|---|---|
| Drag | Orbit |
| Right-drag, middle-drag or <kbd>Shift</kbd>+drag | Pan |
| Wheel | Zoom |
| Double-click | Reset the camera |

## 22. Units, limits and what the physics does

| Quantity | Value |
|---|---|
| Cell size | 1 mm |
| Wave speed in open water | 50–1000 mm/s, default 300 mm/s (ribbon) |
| Wavelength | wave speed / frequency: at 300 mm/s, 100 mm at 3 Hz, 20 mm at 15 Hz, 7.5 mm at 40 Hz, 3 mm at 100 Hz |
| Time step | 0.5 mm ÷ wave speed: 1/600 s at 300 mm/s (playback at 1× then runs 600 steps per real second) |
| Tank size | 120 × 80 mm to 1000 × 800 mm |
| Refractive index | 0.75–3 |
| Reflectivity (partly reflective) | 0–99% of the amplitude |
| Frequencies | 3–100 Hz |
| Moving paths | up to twice the wave speed (Mach 2) |
| Elements on a curve | up to 64 sources or receivers |

What the simulation models:

- The water surface follows the 2D wave equation. Speeds, reflection,
  refraction (Snell's law), diffraction and interference all come from that
  one equation.
- Reflective walls reflect fully. Opaque obstacles and absorbing edges absorb
  with very little echo. Partly reflective obstacles reflect a set fraction at
  every frequency.
- Displayed heights are compressed for visibility (see **Gain**); the waveform
  panel shows the true values.
- The beam pattern is calculated from the simulated waves, not from a
  formula, so it includes everything in the tank.

Known limits:

- Short waves travel slightly slow on the grid, and slower along the axes than
  diagonally. At the default wave speed that is about 0.3% at 15 Hz (20 mm),
  1% at 30 Hz (10 mm) and 3.5% at 50 Hz (6 mm). Over long distances,
  high-frequency rings can look faintly square. Keep wavelengths above about
  6–8 mm, and remember they are shorter inside high-index material. At 3 mm
  (100 Hz at 300 mm/s) waves barely travel along the grid at all; the
  Properties panel warns about this, and raising the wave speed fixes it.
- Big tanks cost more to compute: about 1 ms per step at 400 × 250 mm and 9 ms
  at 1000 × 800 mm, so large tanks at high speed run slower than real time.
- Moving sources, receivers and obstacles travel at up to twice the wave speed
  (Mach 2). The waves squeezed ahead of a fast source must also stay above
  about 8 mm in wavelength to travel at the right speed.
- The wave speed changes only how long one simulation step lasts; the grid
  calculation is the same. So a scene at 600 mm/s and 30 Hz behaves exactly
  like one at 300 mm/s and 15 Hz, at half the simulated time scale.

## 23. Tips and troubleshooting

- **Nothing moves**: check that the simulation is playing (the ribbon's first
  icon shows a pause sign while running) and that the source's amplitude is
  above 0.
- **What is this icon?** Hover over it, or <kbd>Tab</kbd> to it, for its name.
- **Waves look faint or washed out**: raise **Gain**, or move the receiver
  closer.
- **Echoes from the edges**: set **Edges** to absorbing.
- **A laser beam spreads too much**: raise its frequency and widen the beam.
- **Comparing receivers**: set the waveform **Range** to *Auto, shared*.
- **Keys do nothing**: click in the tank first so that no text box, menu or
  dialog has focus.
- **The 3D view is blank**: the browser lacks WebGL2; use the 2D view.
- **Want a clean start**: load a preset, **Clear tank**, or **File › Restore
  defaults…**.
- **A path does nothing**: set what it carries in the Properties panel, and
  check its speed is above 0.
- **Hearing the Doppler shift**: put a receiver in line with a moving source's
  path, ahead of it or behind it, and compare its waveform with the source's.
- **A high-frequency source makes almost no waves**: its wavelength is too
  short for the grid (see the warning under its wavelength). Raise the **Wave
  speed** or lower the frequency.
- **The beam pattern says "settling…" for a while**: waves must first cross
  the tank. A smaller tank or a higher wave speed settles faster.
- **The beam pattern is empty**: set **Edges** to absorbing and add a source.
- **The curve I drew has the wrong shape**: pick the shape under **Curve** in
  the tools panel before drawing a curve array.
- **Panels too narrow for long names or settings**: drag the panel's inner
  edge to widen it.
- **Custom theme hard to read**: watch the contrast line under the pickers in
  Preferences › Colours… and keep it at 4.5:1 or more.
