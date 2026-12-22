# Ripple Tank Simulator: user manual

This manual covers everything you can do in the simulator. For how the code
works, see [dev_docs.md](dev_docs.md).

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
14. [Appearance: themes and wave colours](#14-appearance-themes-and-wave-colours)
15. [Panels and layout](#15-panels-and-layout)
16. [Presets](#16-presets)
17. [Saved page state](#17-saved-page-state)
18. [Keyboard and mouse reference](#18-keyboard-and-mouse-reference)
19. [Units, limits and what the physics does](#19-units-limits-and-what-the-physics-does)
20. [Tips and troubleshooting](#20-tips-and-troubleshooting)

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
| Top bar | Top | Play/Pause, Step, Reset waves, Clear tank, the clock, the view switch (2D top / 3D / Split), Speed, Gain, Edges and the preset menu. |
| Tools panel | Left | Tools for adding sources, receivers and obstacles; the obstacle material; tank size; grid and snapping; appearance; a short help box. |
| Tank view | Centre | The water, in the 2D top view, the 3D view, or both side by side. |
| Waveform panel | Bottom | A scrolling scope with one lane per source and per receiver. |
| Properties panel | Right | Every setting of the selected object, and the list of all objects. |

## 3. Running the simulation

| Control | What it does |
|---|---|
| **Play / Pause** (or <kbd>Space</kbd>) | Starts and stops time. |
| **Step** | Pauses, then advances 10 solver steps (1/60 s of simulated time). Press it repeatedly to move forward frame by frame. |
| **Reset waves** | Flattens the water, restarts the clock at 0 and clears all waveforms. Objects stay. Sources ramp up again from zero. |
| **Clear tank** | Removes every object and resets the waves. Object names start again from S1, R1, Line 1 and so on. |
| **Clock** (`t = … s`) | Simulated time since the last reset. |
| **Speed** | Playback speed as a fraction of real time, from 0.01× to 1× on a logarithmic slider. The default is 0.10×. The label shows the current value. Speed does not depend on the display's refresh rate. |
| **Gain** | Display contrast, from 0.3 to 10 (default 2.5). Wave heights are compressed so faint waves stay visible next to strong ones; higher gain shows faint waves more strongly. It changes only the picture, not the physics or the waveforms. |
| **Edges** | **Absorbing**: waves leave the tank as if it were open water (a perfectly matched layer, shown as a dashed line just inside the rim). **Reflective**: the tank wall reflects waves like a hard wall. |

Very large tanks run more slowly. If the computer cannot keep up, the
simulation slows down rather than freezing.

## 4. Adding objects

1. Pick a tool in the tools panel, or press its key (see the table below).
2. Click in the tank. The object appears with its pivot where you clicked and
   is selected, and the tool switches back to **Select / move**.
3. To place several objects of the same kind, hold <kbd>Shift</kbd> while
   clicking: the tool stays active.

Obstacles are created with the material chosen in the **Material** menu above
the obstacle tools (Reflective, Opaque (absorbing) or Refractive). Picking the
**Lens** tool sets that menu to Refractive.

You can add any number of sources, receivers and obstacles.

| Tool | Key | Kind |
|---|---|---|
| Select / move | <kbd>V</kbd> | Editing |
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

### Handles

The selected object shows handles:

- **White squares** resize: line ends, array and line-source ends, box corner,
  circle radius, lens aperture and thickness, parabola aperture and focus,
  headlight aperture and focus, laser beam width and focus.
- **The round accent dot** (cyan in Midnight, red in White & Red) rotates.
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
  the × in the Objects list, or right-click the object in the tank (this works
  with any tool).

### The Objects list

Lists every object with its icon, colour, name and type (or material for
obstacles). Click a row to select it; click × to delete it.

## 6. Sources

Every source has these settings:

| Setting | Range | Meaning |
|---|---|---|
| Frequency | 3–40 Hz | The main frequency. At 0.3 m/s wave speed, 15 Hz gives a 20 mm wavelength. |
| Amplitude | 0–3 | Drive strength. 0 silences the main tone. |
| Phase | −180° to 180° | Phase offset of the main tone. Equal-frequency sources stay in step with each other, so phase sets their relative timing. |
| Waveform | Continuous sine / Repeating pulse | *Continuous sine* ramps up smoothly over two periods, then runs steadily. *Repeating pulse* sends a short burst (a few cycles under a smooth envelope). |
| Pulse every | 0.1–3 s | Time between pulses (pulse mode only). |
| Rotation | −180° to 180° | Direction (not for point sources). |
| Tones (FDM) | up to 8 extra | See [section 7](#7-multiple-frequencies-fdm). |

Sources are "soft": they add energy to the water without blocking it, so waves
pass through a source without scattering.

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
  (or below the lowest, if that would pass 40 Hz) with the main amplitude.
- Each tone row has its own **frequency** (3–40 Hz), **amplitude** (0–3) and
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

## 14. Appearance: themes and wave colours

| Theme | Look |
|---|---|
| Midnight (default) | Dark panels, cyan accents; waves cyan (peak), teal (flat), black (trough). |
| White & Red | White panels, black text, one red accent, square controls, Schibsted Grotesk type; waves red (peak), paper-white (flat), dark ink (trough). All text is at least 4.5:1 contrast and 12 px. |

- Pick a theme in the **Theme** menu. Switching theme also switches to that
  theme's wave colours and recolours sources and receivers.
- **Peak**, **Flat** and **Trough** colour pickers set the wave colours
  (crest, still water, trough) for the 2D view, the 3D view and the image lanes.
- **Reset** returns the wave colours to the current theme's defaults.

## 15. Panels and layout

- Collapse or expand the tools panel, the Properties panel and the waveform
  panel with their chevron buttons, or with <kbd>[</kbd>, <kbd>]</kbd> and
  <kbd>\</kbd>. A collapsed side panel becomes a thin labelled rail; click it
  to open the panel again.
- Drag the waveform panel's top edge to change its height.
- The browser remembers which panels are collapsed and the waveform panel's
  height.

## 16. Presets

Choose a preset from **Load preset…** in the top bar. It replaces everything in
the tank, sets its own tank size and resets the waves. (**Empty tank** keeps the
current size.)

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

## 17. Saved page state

The simulator remembers your work in this browser. About once a second, and
when you close or leave the page, it saves:

- every object with all its settings (including tones), and the tank size;
- Speed, Gain, Edges, the wave colours, the grid and snap settings, the view,
  the waveform panel's range and span, and whether it was paused;
- separately, the theme and the panel layout.

When you reload, the tank comes back as you left it, but the waves restart from
still water and the zoom and 3D camera are reset.

To start over, load a preset or click **Clear tank**. The saved state belongs
to this browser and this address: a different browser, a private window or a
different address (for example `file://` versus `http://localhost`) starts
fresh. If the saved data cannot be read, the simulator falls back to the Double
slit preset.

## 18. Keyboard and mouse reference

Keys are ignored while you are typing in a box or a menu has focus.

### Keyboard

| Key | Action |
|---|---|
| <kbd>Space</kbd> | Play / pause |
| <kbd>V</kbd> <kbd>P</kbd> <kbd>W</kbd> <kbd>A</kbd> <kbd>H</kbd> <kbd>K</kbd> | Tools: select, point, line source, linear array, headlight, laser |
| <kbd>R</kbd> <kbd>Y</kbd> | Tools: receiver, receiver array |
| <kbd>L</kbd> <kbd>B</kbd> <kbd>X</kbd> <kbd>C</kbd> <kbd>N</kbd> | Tools: line, parabola, box, circle, lens |
| <kbd>Q</kbd> / <kbd>E</kbd> | Rotate the selected object anticlockwise / clockwise |
| <kbd>Delete</kbd> / <kbd>Backspace</kbd> | Delete the selected object |
| <kbd>Ctrl</kbd>/<kbd>Cmd</kbd>+<kbd>D</kbd> | Duplicate the selected object |
| <kbd>Esc</kbd> | Deselect and return to the Select tool |
| <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> | 2D view, 3D view, split |
| <kbd>+</kbd> / <kbd>-</kbd> / <kbd>0</kbd> | Zoom the 2D view in / out / fit |
| <kbd>[</kbd> <kbd>]</kbd> <kbd>\</kbd> | Toggle the tools, Properties and waveform panels |

### Mouse in the 2D view

| Action | Result |
|---|---|
| Click (with a placing tool) | Place an object; <kbd>Shift</kbd>+click keeps the tool |
| Click (Select tool) | Select an object; clicking empty water deselects |
| Drag an object | Move it (<kbd>Alt</kbd> ignores snapping) |
| Drag a white square | Resize |
| Drag the round dot | Rotate (<kbd>Alt</kbd> ignores snapping) |
| Drag a tank-edge grip | Resize the tank |
| Right-click an object | Delete it |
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

## 19. Units, limits and what the physics does

| Quantity | Value |
|---|---|
| Cell size | 1 mm |
| Wave speed in open water | 0.3 m/s (300 mm/s) |
| Wavelength | 300 / frequency mm: 100 mm at 3 Hz, 20 mm at 15 Hz, 7.5 mm at 40 Hz |
| Time step | 1/600 s (playback at 1× runs 600 steps per real second) |
| Tank size | 120 × 80 mm to 1000 × 800 mm |
| Refractive index | 0.75–3 |
| Frequencies | 3–40 Hz |

What the simulation models:

- The water surface follows the 2D wave equation. Speeds, reflection,
  refraction (Snell's law), diffraction and interference all come from that
  one equation.
- Reflective walls reflect fully. Opaque obstacles and absorbing edges absorb
  with very little echo.
- Displayed heights are compressed for visibility (see **Gain**); the waveform
  panel shows the true values.

Known limits:

- Short waves travel very slightly slow on the grid, and slightly slower along
  the axes than diagonally: about 1% at 30 Hz, 0.3% at 15 Hz. Over long
  distances, high-frequency rings can look faintly square. Below 20 Hz it is
  not visible. Keep wavelengths above about 8 mm (≤ 40 Hz in open water, less
  inside high-index material).
- Big tanks cost more to compute: about 1 ms per step at 400 × 250 mm and 9 ms
  at 1000 × 800 mm, so large tanks at high speed run slower than real time.

## 20. Tips and troubleshooting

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
