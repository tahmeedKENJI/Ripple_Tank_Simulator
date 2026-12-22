# Ripple Tank Simulator: user manual

This manual covers everything you can do in the simulator. For how the code
works, see [dev_docs.md](dev_docs.md).

The simulator has two **workspaces**, switched with the buttons next to its
name in the top bar:

- **Ripple tank**: sources, receivers and obstacles that stay where you put
  them. Sections 3–13 describe it.
- **Doppler Zone**: sources and receivers that move along paths you draw, to
  show the Doppler effect, with the same obstacles as the Ripple tank. See
  [section 14](#14-the-doppler-zone).

Each workspace keeps its own objects and tank size; everything else (playback,
wave speed, views, grid, themes) is shared.

## Contents

1. [Starting the simulator](#1-starting-the-simulator)
2. [The screen](#2-the-screen)
3. [Running the simulation](#3-running-the-simulation)
4. [Adding objects](#4-adding-objects)
5. [Selecting and editing objects](#5-selecting-and-editing-objects)
6. [Sources](#6-sources)
7. [Multiple frequencies (FDM)](#7-multiple-frequencies-fdm)
8. [Receivers](#8-receivers)
9. [Obstacles](#9-obstacles)
10. [The tank](#10-the-tank)
11. [Grid and snapping](#11-grid-and-snapping)
12. [Views: 2D, 3D and split](#12-views-2d-3d-and-split)
13. [The waveform panel](#13-the-waveform-panel)
14. [The Doppler Zone](#14-the-doppler-zone)
15. [Appearance: themes and wave colours](#15-appearance-themes-and-wave-colours)
16. [Panels and layout](#16-panels-and-layout)
17. [Presets](#17-presets)
18. [Saved page state](#18-saved-page-state)
19. [Keyboard and mouse reference](#19-keyboard-and-mouse-reference)
20. [Units, limits and what the physics does](#20-units-limits-and-what-the-physics-does)
21. [Tips and troubleshooting](#21-tips-and-troubleshooting)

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

On first start, the tank opens with the **Double slit** preset, running at
0.10× real time.

## 2. The screen

| Area | Where | What it holds |
|---|---|---|
| Top bar | Top | The workspace switch (Ripple tank / Doppler Zone), Play/Pause, Step, Reset waves, Clear tank, the clock, the view switch (2D top / 3D / Split), Speed, Gain, Edges and the preset menu. |
| Tools panel | Left | Editing and selection tools; the workspace's own tools (sources and receivers in the Ripple tank; path drawing and stationary sources and receivers in the Doppler Zone); obstacles (both workspaces); tank size and wave speed; grid and snapping; appearance; a short help box. |
| Tank view | Centre | The water, in the 2D top view, the 3D view, or both side by side. |
| Waveform panel | Bottom | A scrolling scope with one lane per source and per receiver. |
| Properties panel | Right | Every setting of the selected object, and the list of all objects. |

## 3. Running the simulation

| Control | What it does |
|---|---|
| **Play / Pause** (or <kbd>Space</kbd>) | Starts and stops time. |
| **Step** | Pauses, then advances 10 solver steps (1/60 s of simulated time). Press it repeatedly to move forward frame by frame. |
| **Reset waves** | Flattens the water, restarts the clock at 0 and clears all waveforms. Objects stay. Sources ramp up again from zero, and moving sources and receivers go back to the start of their paths. |
| **Clear tank** | Removes every object in the current workspace and resets the waves. Object names start again from S1, R1, Line 1 and so on. |
| **Clock** (`t = … s`) | Simulated time since the last reset. |
| **Speed** | Playback speed as a fraction of real time, from 0.01× to 1× on a logarithmic slider. The default is 0.10×. The label shows the current value. Speed does not depend on the display's refresh rate. |
| **Gain** | Display contrast, from 0.3 to 10 (default 2.5). Wave heights are compressed so faint waves stay visible next to strong ones; higher gain shows faint waves more strongly. It changes only the picture, not the physics or the waveforms. |
| **Edges** | **Absorbing**: waves leave the tank as if it were open water (a perfectly matched layer, shown as a dashed line just inside the rim). **Reflective**: the tank wall reflects waves like a hard wall. |

Very large tanks run more slowly. If the computer cannot keep up, the
simulation slows down rather than freezing.

## 4. Adding objects

This section describes the Ripple tank's tools. The Doppler Zone's are in
[section 14](#14-the-doppler-zone).

1. Pick a tool in the tools panel, or press its key (see the table below).
2. Click in the tank. The object appears with its pivot where you clicked and
   is selected, and the tool switches back to **Select / move**.
3. To place several objects of the same kind, hold <kbd>Shift</kbd> while
   clicking: the tool stays active.

Obstacles are created with the material chosen in the **Material** menu above
the obstacle tools (Reflective, Opaque (absorbing) or Refractive). Picking the
**Lens** tool sets that menu to Refractive. The obstacle tools are the same in
both workspaces; in the Doppler Zone, Line and Circle use
<kbd>Shift</kbd>+<kbd>L</kbd> and <kbd>Shift</kbd>+<kbd>C</kbd> (plain
<kbd>L</kbd> and <kbd>C</kbd> draw paths there). Each tool's tooltip shows the
key for the current workspace.

You can add any number of sources, receivers and obstacles.

| Tool | Key | Kind |
|---|---|---|
| Select / move | <kbd>V</kbd> | Editing |
| Box select | <kbd>M</kbd> | Editing (both workspaces) |
| Lasso select | <kbd>O</kbd> | Editing (both workspaces) |
| Delete | <kbd>D</kbd> | Editing (both workspaces) |
| Point | <kbd>P</kbd> | Source |
| Line (plane wave) | <kbd>W</kbd> | Source |
| Linear array | <kbd>A</kbd> | Source |
| Parabolic headlight | <kbd>H</kbd> | Source |
| Laser | <kbd>K</kbd> | Source |
| Receiver | <kbd>R</kbd> | Receiver |
| Receiver array | <kbd>Y</kbd> | Receiver |
| Line | <kbd>L</kbd> | Obstacle |
| Parabola | <kbd>B</kbd> | Obstacle |
| Box | <kbd>X</kbd> | Obstacle |
| Circle | <kbd>C</kbd> | Obstacle |
| Lens | <kbd>N</kbd> | Obstacle |

Names are given automatically: sources S1, S2, …; receivers R1, R2, …;
obstacles by shape (Line 1, Box 1, …). Each source and receiver gets its own
colour, which is used in the tank, in the 3D view and in its waveform lane.

## 5. Selecting and editing objects

### Selecting

- Click an object in the tank (with the Select tool), or click its row in the
  **Objects** list on the right.
- Hovering over an object highlights it.
- <kbd>Esc</kbd> deselects and returns to the Select tool.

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
| Doppler Zone path | The centre of the drawing (a circle's centre) |

### Handles

The selected object shows handles:

- **White squares** resize: line ends, array and line-source ends, box corner,
  circle radius, lens aperture and thickness, parabola aperture and focus,
  headlight aperture and focus, laser beam width and focus, and the points
  of Doppler Zone paths (see [section 14](#14-the-doppler-zone)).
- **The round accent dot** (in the theme's accent colour) rotates.
  A dashed line joins it to the pivot.
- Dragging the end of a line or of an array changes both its length and its
  direction.
- With **Snap rotation** on, any handle that changes the angle snaps it to the
  interval; hold <kbd>Alt</kbd> to rotate freely.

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
- Some settings appear only when relevant (for example *Pulse every* only for
  pulsed sources, *Refr. index* only for refractive obstacles, *Focus at* only
  for a focused laser).
- Size limits grow with the tank.
- **Position**: the pivot's position in mm, measured from the tank's top-left
  corner (y grows downwards).
- **Duplicate** and **Delete** buttons.
- For sources, the open-water wavelength of each tone (λ ≈ … mm).

### Duplicating and deleting

- **Duplicate**: <kbd>Ctrl</kbd>+<kbd>D</kbd> (<kbd>Cmd</kbd>+<kbd>D</kbd> on a
  Mac) or the Duplicate button. The copy appears 15 mm down and to the right
  (snapped to the grid if snapping is on) and gets the next free name. Its
  tones are independent of the original's.
- **Delete**: <kbd>Delete</kbd> or <kbd>Backspace</kbd>, the Delete button,
  the × in the Objects list, the Delete tool, or right-click the object in the
  tank (this works with any tool).

### The Objects list

Lists every object in the current workspace with its icon, colour, name and
type (or material for obstacles; "Path · Tx" or "Path · Rx" for paths that
carry a source or receiver). Click a row to select it, Shift+click to add it to
the selection, click × to delete it.

## 6. Sources

Every source has these settings:

| Setting | Range | Meaning |
|---|---|---|
| Frequency | 3–100 Hz | The main frequency. At the default wave speed (300 mm/s), 15 Hz gives a 20 mm wavelength. The wavelength line warns when a frequency is too high for the grid at the current wave speed (see below). |
| Amplitude | 0–3 | Drive strength. 0 silences the main tone. |
| Phase | −180° to 180° | Phase offset of the main tone. Equal-frequency sources stay in step with each other, so phase sets their relative timing. |
| Waveform | Continuous sine / Repeating pulse | *Continuous sine* ramps up smoothly over two periods, then runs steadily. *Repeating pulse* sends a short burst (a few cycles under a smooth envelope). |
| Pulse every | 0.1–3 s | Time between pulses (pulse mode only). |
| Rotation | −180° to 180° | Direction (not for point sources). |
| Tones (FDM) | up to 8 extra | See [section 7](#7-multiple-frequencies-fdm). |

Sources are "soft": they add energy to the water without blocking it, so waves
pass through a source without scattering.

### High frequencies and the grid

The water is simulated on a 1 mm grid, so a wave needs several cells per
wavelength to travel properly. The wavelength is the wave speed divided by the
frequency (300 / *f* mm at the default speed). Below the selected source's
wavelength line, a warning appears when any of its tones is shorter than 6 mm:

- below 6 mm, the wave travels measurably too slowly, and faster diagonally
  than along the grid;
- at about 3 mm it barely leaves the source at all (at the default speed, that
  is 100 Hz).

To use high frequencies, raise the **Wave speed** in the Tank section
([section 10](#10-the-tank)): at 600 mm/s everything up to 100 Hz stays
sharp. The line under the wave speed control shows the highest sharp
frequency.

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
backwards (it has no baffle).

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
wide. Here the wavelength is 7–100 mm, so the beam spreads as it travels, the
way a real Gaussian beam would at this scale. A higher frequency and a wider
beam keep it narrower. A focused beam's narrowest point sits a little short of
the set focus; that is real physics too (focal shift).

## 7. Multiple frequencies (FDM)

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

## 8. Receivers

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
| Waveforms | Stacked traces / Image (element × time) | How its lane shows the elements (see [section 13](#13-the-waveform-panel)). |
| Rotation | −180° to 180° | Direction of the line. |

Handles: drag either end to change length and direction, or the rotate dot.

## 9. Obstacles

### Materials

| Material | Behaviour | How it looks |
|---|---|---|
| Reflective | A hard wall: waves bounce off it. | Solid |
| Opaque (absorbing) | Soaks waves up: they enter without bouncing and die out inside. Reflects only about 1–3%, and even an 8 mm wall passes nothing. | Hatched |
| Refractive | Water of a different depth: waves slow down by the refractive index *n* and bend at its boundary. | Tinted, labelled with *n* |

Every obstacle has a **Material** menu, and refractive ones a **Refr. index**
(0.75–3; above 1 is slower, below 1 faster). Every shape except the circle has
a **Rotation**. When obstacles overlap, the one added later wins.

### Shapes

| Shape | Settings | Handles |
|---|---|---|
| Line | Length (4 mm up to 1.5 × the larger tank side), Thickness (2–30 mm) | Both ends (length and direction), no separate rotate dot |
| Parabola | Focal length (3 mm up to half the larger side), Aperture (6 mm up to 1.5 ×), Thickness (2–20 mm) | Aperture (rim), focus (marked on the axis), rotate |
| Box | Width, Height (4 mm up to 1.5 × the larger side) | Corner (width and height together), rotate |
| Circle | Radius (3 mm up to half the larger side) | Radius |
| Lens | Aperture (10 mm up to 1.5 ×), Thickness (2 mm up to half the larger side) | Aperture, thickness, rotate |

A lens is biconvex: the overlap of two circles. As a refractive obstacle with
*n* > 1 it focuses plane waves; a reflective parabola also focuses them, at its
focus.

## 10. The tank

The tank is measured in millimetres; one simulation cell is 1 mm.

- **Size**: type the width and height in the Tank boxes (from 120 × 80 mm up to
  1000 × 800 mm) and press <kbd>Enter</kbd>.
- **Drag to resize**: in Select mode, drag the grips just outside the tank's
  right edge, bottom edge or bottom-right corner. A dashed outline and the new
  size show while you drag.
- **Fit to view**: reshapes the tank to match the 2D view's shape, keeping its
  area.
- Resizing keeps the top-left corner fixed. Water in the overlapping region is
  kept, and objects that would end up outside are pulled back to the edge.
- **Edges** (top bar): absorbing or reflective, see [section 3](#3-running-the-simulation).
- A 50 mm scale bar sits in the 2D view's bottom-left corner.

### Wave speed

**Wave speed**, under the tank size, sets how fast waves travel in open water:
50 to 1000 mm/s, default 300 mm/s (about a real shallow ripple tank). Drag the
slider or type a value and press <kbd>Enter</kbd>.

- It applies to both workspaces and is saved with the page.
- Changing it restarts the waves (the objects stay).
- Every wavelength changes with it: the wavelength is the wave speed divided by
  the frequency. Refractive materials still slow the wave by their index.
- Higher speeds let higher frequencies stay sharp: a wave needs about 6 mm per
  wavelength on the 1 mm grid. The line under the control shows the highest
  sharp frequency and the top speed for moving paths.
- In the Doppler Zone, the Mach number is the path speed divided by the wave
  speed, and paths can move at up to twice the wave speed (Mach 2).
- A higher wave speed means more simulation steps per simulated second
  (twice the wave speed: 600 steps per second at 300 mm/s). Playback at 1×
  may then run slower than real time, especially in a big tank; the clock
  always shows simulated time.

## 11. Grid and snapping

The **Grid** section of the tools panel:

| Control | Default | What it does |
|---|---|---|
| Spacing | 10 mm | Distance between gridlines (2–200 mm), measured from the tank's top-left corner. |
| Opacity | 25% | How strongly the gridlines show, from 0% (hidden) to 100%. Use the slider or type a percentage. Every fifth line is stronger. When zoomed far out, lines closer than 5 px are left out. |
| Snap to grid | Off | When placing, dragging or duplicating an object, its pivot lands on the nearest grid point. |
| Snap rotation | Off, 15° | Rounds angles to the typed interval (0.5–180°) for rotate handles, angle-changing end handles, the Rotation slider and <kbd>Q</kbd>/<kbd>E</kbd>. The interval box is active only while the box is ticked. |

- Hold <kbd>Alt</kbd> while placing or dragging to ignore both snaps for that
  action.
- A value typed into the Rotation number box is used exactly, even with
  rotation snap on.
- Resizing with handles does not snap.
- Gridlines show in the 2D view only.

## 12. Views: 2D, 3D and split

Switch with the **2D top / 3D / Split** buttons or the keys <kbd>1</kbd>,
<kbd>2</kbd>, <kbd>3</kbd>.

### 2D top view

An overhead, true-to-scale view. Peaks, still water and troughs are drawn in
the three wave colours. Objects are drawn on top, with names next to sources
and receivers.

| Action | How |
|---|---|
| Zoom | Mouse wheel (zooms about the pointer), trackpad pinch, the **−** / **+** buttons, or <kbd>+</kbd> / <kbd>-</kbd>. The zoom level shows between the buttons. |
| Pan | Drag empty water while zoomed in, or middle-drag at any time. |
| Fit | **Fit** button, <kbd>0</kbd>, or double-click empty water (Select tool). |

All editing (placing, moving, handles, tank grips) happens in the 2D view.

### 3D view

The water as a lit height field, with tall posts marking sources and
receivers (posts along line sources, arrays and receiver arrays). Obstacles are
shaded by material.

| Action | How |
|---|---|
| Orbit | Drag |
| Pan | Right-drag, middle-drag, or <kbd>Shift</kbd>+drag |
| Zoom | Mouse wheel |
| Reset camera | Double-click |

### Split

The 2D view and the 3D view side by side. Both stay live.

## 13. The waveform panel

The bottom panel records every source and receiver as a scrolling trace, newest
on the right, with time marks along the bottom.

- **Source lanes** show the drive signal (the sum of all its tones).
- **Receiver lanes** show the measured surface height.
- Each lane's left margin shows the object's name (in its colour), its kind
  and its peak value; the current vertical range (±…) is shown at the top-left
  of the plot.

| Control | Options | What it does |
|---|---|---|
| Range | Auto, each lane / Auto, shared / Fixed ± | Vertical scale of receiver lanes. *Each lane* scales every lane to its own signal. *Shared* uses one scale for all receivers, so their amplitudes compare directly. *Fixed* uses the value typed in the box next to it (values outside are clipped). Source lanes always scale automatically. |
| Span | 0.25, 0.5, 1, 2, 4, 6 s | How much time the panel shows. |

A **receiver array** gets a taller lane, with element numbers in the right
margin:

- **Stacked traces**: one small trace per element, top to bottom (a "wiggle
  plot"). The time shift between traces shows a wavefront's tilt.
- **Image (element × time)**: each element is a row coloured by height in the
  wave colours. Interference fringes and wavefront tilt show at a glance.

Resize the panel by dragging its top edge. Collapse it with its chevron or
<kbd>\</kbd>.

## 14. The Doppler Zone

The Doppler Zone is a second workspace for things that move. You draw paths,
and a path can carry a point source (Tx) or a point receiver (Rx) that travels
along it. A moving source squeezes the waves ahead of it and stretches them
behind (the Doppler effect); a moving receiver meets the waves faster or slower
than they arrive. Faster than the waves (above the wave speed, 300 mm/s by
default), a source leaves a V-shaped wake: a Mach cone. Obstacles work here as
in the Ripple tank, so moving sources can reflect off walls, pass slits or
shine through lenses.

Click **Doppler Zone** in the top bar to switch. The first time, it opens with
the *Passing source* preset. Its objects and tank size are kept separately from
the Ripple tank's, and switching back and forth keeps both as they were (the
waves restart).

### Tools

| Tool | Key | What it does |
|---|---|---|
| Select / move | <kbd>V</kbd> | As in the Ripple tank. |
| Box select | <kbd>M</kbd> | Select by rectangle (see [section 5](#5-selecting-and-editing-objects)). |
| Lasso select | <kbd>O</kbd> | Select by loop. |
| Delete | <kbd>D</kbd> | Click or drag across objects to delete them. |
| Line | <kbd>L</kbd> | Draw a straight path: press at the start, drag to the end, release. |
| Circle | <kbd>C</kbd> | Draw a circular path: press at the centre, drag out to the radius. The path starts on the right of the circle and runs clockwise. |
| Pen | <kbd>G</kbd> | Draw a curved path from points (see below). |
| Free draw | <kbd>F</kbd> | Press and drag to draw a freehand path; it is smoothed slightly when you let go. |
| Point source | <kbd>P</kbd> | A source that stays where you put it (same settings as in the Ripple tank). |
| Receiver | <kbd>R</kbd> | A receiver that stays where you put it. |
| Material menu | | The material for new obstacles, as in the Ripple tank. |
| Line (obstacle) | <kbd>Shift</kbd>+<kbd>L</kbd> | A straight wall (see [section 9](#9-obstacles)). |
| Parabola | <kbd>B</kbd> | A parabolic wall. |
| Box | <kbd>X</kbd> | A rectangular block. |
| Circle (obstacle) | <kbd>Shift</kbd>+<kbd>C</kbd> | A round block. |
| Lens | <kbd>N</kbd> | A biconvex lens (sets the material to Refractive). |

Obstacles are placed with a click, like in the Ripple tank, and stay still:
only path carriers move.

A hint above the bottom of the tank explains the active drawing or selection
tool. With **Snap to grid** on, line ends, circle centres and radii, and pen
points snap to the grid (hold <kbd>Alt</kbd> to draw freely); freehand strokes
never snap. After drawing, the new path is selected and the tool returns to
Select; hold <kbd>Shift</kbd> while drawing to keep the tool.

### Drawing with the pen

| Action | Result |
|---|---|
| Click | Add a corner point. |
| Press and drag | Add a smooth point; dragging pulls out its curve handles (both sides move together). |
| Click the first point (once there are at least three) | Close the path into a loop and finish. |
| Double-click or <kbd>Enter</kbd> | Finish an open path. |
| <kbd>Backspace</kbd> | Remove the last point. |
| <kbd>Esc</kbd> or right-click | Cancel the drawing. |

While you draw, a dashed preview follows the pointer; the first point is drawn
larger.

### Paths in the tank

A path is drawn as a line in the colour of what it carries (dashed while it
carries nothing), with arrows showing the direction of travel and a small ring
where travel starts. The moving source (a dot with a ring) or receiver (a ring
with crosshairs) is shown at its current position, with the path's name.

Edit a selected path by dragging:

| Shape | Handles |
|---|---|
| Line | Both end points. |
| Circle | The radius (on the right of the circle). |
| Pen | Each point (white square), and each smooth point's curve handles (small dots joined to the point). The two handles of a point stay mirrored, so the curve stays smooth. |
| Free draw | None: move or rotate the whole path. |

Drag a path's line to move the whole path. <kbd>Q</kbd>/<kbd>E</kbd> and the
**Rotation** setting rotate it about its pivot (the centre of the drawing).

### Path settings

Select a path to see its settings in the Properties panel:

| Setting | Options / range | Meaning |
|---|---|---|
| Carries | Nothing (path only) / Point source (Tx) / Point receiver (Rx) | What moves along the path. A path that carries something takes the next source or receiver colour and gets a waveform lane. |
| Frequency, Amplitude, Phase, Waveform, Pulse every, Tones (FDM) | as for sources | Shown when the path carries a source: the same settings as a point source in the Ripple tank ([sections 6](#6-sources) and [7](#7-multiple-frequencies-fdm)). |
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

Moving sources and receivers go back to the start of their paths when you press
**Reset waves**, and pause with the simulation.

### Doppler Zone presets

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
| Empty tank (keep size) | Removes everything, keeps the tank size. |

### What to expect

- For a source moving at speed *v* straight towards a receiver, the receiver
  hears *f* / (1 − *v*/*c*); moving away, *f* / (1 + *v*/*c*), where *c* is
  the wave speed. For a receiver moving towards a still source, *f* (1 + *v*/*c*);
  away, *f* (1 − *v*/*c*). Checked in the simulator to within 1% at Mach 0.2
  and 0.4.
- The squeezed waves ahead of a fast source have a short wavelength,
  (*c* − *v*) / *f*. Below about 8 mm the grid starts to slow them (see
  [section 20](#20-units-limits-and-what-the-physics-does)): at Mach 0.6 and
  20 Hz the wave ahead measures about 53 Hz instead of 50. Use a lower
  frequency for fast sources.
- When a sweeping carrier jumps from the end back to the start, the source
  restarts in a new place, so the waves show a break there. *Oscillate* and
  closed paths move smoothly.

## 15. Appearance: themes and wave colours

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
least 10:1) and at least 12 px.

- Pick a theme in the **Theme** menu. Switching theme also switches to that
  theme's wave colours and recolours sources and receivers.

### The Custom theme

Choose **Custom** in the Theme menu to show four colour pickers:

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
- **Peak**, **Flat** and **Trough** colour pickers set the wave colours
  (crest, still water, trough) for the 2D view, the 3D view and the image lanes.
- **Reset** returns the wave colours to the current theme's defaults.

## 16. Panels and layout

- Collapse or expand the tools panel, the Properties panel and the waveform
  panel with their chevron buttons, or with <kbd>[</kbd>, <kbd>]</kbd> and
  <kbd>\</kbd>. A collapsed side panel becomes a thin labelled rail; click it
  to open the panel again.
- Drag the waveform panel's top edge to change its height.
- Drag the inner edge of the tools panel or the Properties panel (the border
  next to the tank; it lights up under the pointer) to make the panel wider or
  narrower. The tools panel goes from 170 to 440 px, the Properties panel from
  240 to 620 px, and the tank always keeps at least 360 px. Double-click the
  edge to go back to the default width.
- The browser remembers which panels are collapsed, the side panels' widths
  and the waveform panel's height.

## 17. Presets

Choose a preset from **Load preset…** in the top bar. It replaces everything in
the current workspace's tank, sets its own tank size and resets the waves.
(**Empty tank** keeps the current size.) The menu lists the current workspace's
presets; the Ripple tank's are below, the Doppler Zone's in
[section 14](#14-the-doppler-zone).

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

## 18. Saved page state

The simulator remembers your work in this browser. About once a second, and
when you close or leave the page, it saves:

- both workspaces: every object with all its settings (including tones and
  path shapes), each tank's size, and which workspace was open;
- Speed, Gain, Edges, the wave speed, the wave colours, the grid and snap settings, the view,
  the waveform panel's range and span, and whether it was paused;
- separately, the theme, the custom theme colours and the panel layout.

When you reload, both tanks come back as you left them, but the waves restart
from still water, moving sources and receivers start again from the beginning
of their paths, and the zoom and 3D camera are reset. Saves from before the
Doppler Zone existed still load, into the Ripple tank.

To start over, load a preset or click **Clear tank**. The saved state belongs
to this browser and this address: a different browser, a private window or a
different address (for example `file://` versus `http://localhost`) starts
fresh. If the saved data cannot be read, the simulator falls back to the Double
slit preset.

## 19. Keyboard and mouse reference

Keys are ignored while you are typing in a box or a menu has focus.

### Keyboard

| Key | Action |
|---|---|
| <kbd>Space</kbd> | Play / pause |
| <kbd>V</kbd> <kbd>M</kbd> <kbd>O</kbd> <kbd>D</kbd> | Tools in both workspaces: select, box select, lasso select, delete |
| <kbd>P</kbd> <kbd>W</kbd> <kbd>A</kbd> <kbd>H</kbd> <kbd>K</kbd> | Ripple tank tools: point, line source, linear array, headlight, laser |
| <kbd>R</kbd> <kbd>Y</kbd> | Ripple tank tools: receiver, receiver array |
| <kbd>L</kbd> <kbd>B</kbd> <kbd>X</kbd> <kbd>C</kbd> <kbd>N</kbd> | Ripple tank tools: line, parabola, box, circle, lens |
| <kbd>L</kbd> <kbd>C</kbd> <kbd>G</kbd> <kbd>F</kbd> | Doppler Zone tools: line, circle, pen, free draw paths |
| <kbd>P</kbd> <kbd>R</kbd> | Doppler Zone tools: stationary point source, receiver |
| <kbd>Shift</kbd>+<kbd>L</kbd> <kbd>B</kbd> <kbd>X</kbd> <kbd>Shift</kbd>+<kbd>C</kbd> <kbd>N</kbd> | Doppler Zone tools: line, parabola, box, circle, lens obstacles |
| <kbd>Q</kbd> / <kbd>E</kbd> | Rotate the selected objects anticlockwise / clockwise |
| <kbd>Delete</kbd> / <kbd>Backspace</kbd> | Delete the selected objects (while drawing with the pen: remove the last point) |
| <kbd>Ctrl</kbd>/<kbd>Cmd</kbd>+<kbd>D</kbd> | Duplicate the selected objects |
| <kbd>Enter</kbd> | Finish a pen path |
| <kbd>Esc</kbd> | Cancel a drawing; otherwise deselect and return to the Select tool |
| <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> | 2D view, 3D view, split |
| <kbd>+</kbd> / <kbd>-</kbd> / <kbd>0</kbd> | Zoom the 2D view in / out / fit |
| <kbd>[</kbd> <kbd>]</kbd> <kbd>\</kbd> | Toggle the tools, Properties and waveform panels |

### Mouse in the 2D view

| Action | Result |
|---|---|
| Click (with a placing tool) | Place an object; <kbd>Shift</kbd>+click keeps the tool |
| Click (Select tool) | Select an object; clicking empty water deselects |
| <kbd>Shift</kbd>+click (Select tool) | Add the object to the selection, or take it out |
| Drag an object | Move it, and everything else selected with it (<kbd>Alt</kbd> ignores snapping) |
| Drag (Box select / Lasso select) | Select the objects whose pivots fall inside; <kbd>Shift</kbd> adds |
| Click or drag (Delete tool) | Delete the objects clicked or passed over |
| Drag (Line / Circle / Free draw) | Draw a path (Doppler Zone) |
| Click, press-and-drag (Pen) | Add corner or smooth points (Doppler Zone); double-click finishes |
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

## 20. Units, limits and what the physics does

| Quantity | Value |
|---|---|
| Cell size | 1 mm |
| Wave speed in open water | 50–1000 mm/s, default 300 mm/s (Tank panel) |
| Wavelength | wave speed / frequency: at 300 mm/s, 100 mm at 3 Hz, 20 mm at 15 Hz, 7.5 mm at 40 Hz, 3 mm at 100 Hz |
| Time step | 0.5 mm ÷ wave speed: 1/600 s at 300 mm/s (playback at 1× then runs 600 steps per real second) |
| Tank size | 120 × 80 mm to 1000 × 800 mm |
| Refractive index | 0.75–3 |
| Frequencies | 3–100 Hz |
| Moving paths | up to twice the wave speed (Mach 2) |

What the simulation models:

- The water surface follows the 2D wave equation. Speeds, reflection,
  refraction (Snell's law), diffraction and interference all come from that
  one equation.
- Reflective walls reflect fully. Opaque obstacles and absorbing edges absorb
  with very little echo.
- Displayed heights are compressed for visibility (see **Gain**); the waveform
  panel shows the true values.

Known limits:

- Short waves travel slightly slow on the grid, and slower along the axes than
  diagonally. At the default wave speed that is about 0.3% at 15 Hz (20 mm),
  1% at 30 Hz (10 mm) and 3.5% at 50 Hz (6 mm). Over long distances,
  high-frequency rings can look faintly square. Keep wavelengths above about
  6–8 mm, and remember they are shorter inside high-index material. At 3 mm
  (100 Hz at 300 mm/s) waves barely travel along the grid at all; the
  inspector warns about this, and raising the wave speed fixes it.
- Big tanks cost more to compute: about 1 ms per step at 400 × 250 mm and 9 ms
  at 1000 × 800 mm, so large tanks at high speed run slower than real time.
- Moving sources and receivers travel at up to twice the wave speed (Mach 2).
  The waves squeezed ahead of a fast source must also stay above about 8 mm in
  wavelength to travel at the right speed.
- The wave speed changes only how long one simulation step lasts; the grid
  calculation is the same. So a scene at 600 mm/s and 30 Hz behaves exactly
  like one at 300 mm/s and 15 Hz, at half the simulated time scale.

## 21. Tips and troubleshooting

- **Nothing moves**: check that the simulation is playing (the button reads
  *Pause* while running) and that the source's amplitude is above 0.
- **Waves look faint or washed out**: raise **Gain**, or move the receiver
  closer.
- **Echoes from the edges**: set **Edges** to *Absorbing*.
- **A laser beam spreads too much**: raise its frequency and widen the beam.
- **Comparing receivers**: set the waveform **Range** to *Auto, shared*.
- **Keys do nothing**: click in the tank first so that no text box has focus.
- **The 3D view is blank**: the browser lacks WebGL2; use the 2D view.
- **Want a clean start**: load a preset, or **Clear tank**.
- **A path does nothing**: set what it carries in the Properties panel, and
  check its speed is above 0.
- **Hearing the Doppler shift**: put a receiver in line with a moving source's
  path, ahead of it or behind it, and compare its waveform with the source's.
- **A high-frequency source makes almost no waves**: its wavelength is too
  short for the grid (see the warning under its wavelength). Raise the **Wave
  speed** in the Tank panel or lower the frequency.
- **Panels too narrow for long names or settings**: drag the panel's inner
  edge to widen it.
- **Custom theme hard to read**: watch the contrast line under the pickers and
  keep it at 4.5:1 or more.
