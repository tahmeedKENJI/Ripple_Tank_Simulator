# js/render/scope.js

[← Overview](../../README.md)

## Purpose

Records a sample of every source's drive signal and every receiver's measured
height after each solver step, and draws them in the waveform panel: one lane
per source and receiver, scrolling with simulated time.

## Exports

| Name | Meaning |
|---|---|
| `RT.Recorder` | Ring buffers of samples per object and channel. |
| `RT.Scope` | The panel renderer, on `#scope`. |

## Recorder

| Member | Meaning |
|---|---|
| `buffers` | `Map(id → Float32Array[])`: one array of `HISTORY` (4096) samples per channel. Sources and receivers (including path carriers) have one channel; a receiver array or receivers on a curve (`RT.objects.isRxArray`) have one per element. Paths carrying nothing or an obstacle have no lane. |
| `head` | Next write index, shared by all buffers. |
| `count` | Valid samples so far (up to `HISTORY`). |
| `sync(objects)` | Adds buffers for new sources and receivers, replaces them when a receiver array's element count changes, drops them for removed objects. Called by the app whenever objects are added, removed or a receiver array changes. |
| `record(sim, objects)` | After each step: sources (moving or not) record `RT.signal(o, time)`; receivers `sim.sample(x, y)`; moving receivers sample at `RT.paths.pos(o)`; receiver arrays and receivers on a curve sample each element position (`elementPositions`). A curve array of sources records its undelayed drive signal. Advances `head`. |
| `clear()` | Zeroes everything (Reset waves). |
| `reset()` | Drops every buffer (the wave speed changed `HISTORY`); the next `sync()` allocates new ones. |
| `channelCount(id)` | Number of channels for an object. |
| `latest(id, n, out, ch)` | Copies the newest n samples of one channel into `out`, oldest first, zero-padded if fewer exist. |

4096 samples at 600 per second is 6.8 s, enough for the longest 6 s span.

## Scope layout

| Constant | Value | Meaning |
|---|---|---|
| `GUTTER` | 96 px | Left margin for name, kind and peak. |
| `RIGHT` | 30 px | Right margin for receiver-array element numbers. |
| `AXIS_H` | 18 px | Time labels at the bottom. |
| `LANE_MIN` | 46 px | Minimum lane height. |

- `traces()`: sources first, then receivers, in object order.
- `laneMin(o)`: 46 px, or for receiver arrays and receivers on a curve 4 px per element (70–160) in
  image mode and 12 px per element (90–240) stacked.
- `layout(traces)`: each lane gets its minimum plus a proportional share of
  any spare height. If the minima exceed the panel, the canvas grows taller
  and the panel scrolls.
- `resize()` runs when the panel resizes or the set of lanes changes
  (`keyOf()` compares ids and minimum heights).

## Vertical scale: `scaleFor(o, peak)`

| Case | Scale |
|---|---|
| Receiver, range *fixed* | `app.scopeFixed` |
| Receiver, range *shared* | `sharedScale`: the largest receiver peak, smoothed |
| Otherwise (including every source) | The lane's own peak, smoothed |

Smoothing jumps up immediately and eases down by 5% per frame, so lanes do not
jitter. Floors: 0.05 for sources, 0.01 for receivers.

## `draw()`

1. Fill the background; show a hint if there are no sources or receivers.
2. Reallocate the scratch array if `HISTORY` changed; `n` = samples in the
   span (`scopeSpan / DT`).
3. Compute every lane's peak over the span (all channels), then the shared
   receiver scale.
4. Time grid: ticks every 0.05, 0.1 or 0.25 s depending on the span, aligned to
   absolute simulated time, labelled at the bottom.
5. For each lane: highlight if selected (`app.isSelected`, so every selected object's lane); draw a separator; clip to the plot
   area (so a fixed range clips instead of overlapping other lanes); draw a
   dashed zero line and the trace (`trace()`), or the receiver array
   (`drawArray()`); write element numbers; write the name, kind label
   ("point drive", "laser drive", "moving source", "moving receiver",
   "array, 24 el.", "receiver"), peak, and the
   range label (±value, plus "fixed" or "shared").

### `trace(data, n, x0, W, mid, amp)`

Draws n samples across W pixels. When there are more samples than pixels it
decimates to one column per pixel, drawing each column's minimum and maximum so
peaks are never lost.

### `drawArray(...)`

- **Image**: one row per element, one column per pixel (or sample), each
  coloured through `colorMap()` (a 256-entry trough → flat → peak table cached
  by colour) from the value divided by the scale, clipped to ±1. Smoothing is
  enabled only when rows are tall.
- **Stacked**: one band per element with a faint zero line and the trace,
  amplitude 0.8 of the band, so neighbours may overlap slightly as in a wiggle
  plot.
- Leaves `pendingLabels` for the element numbers: every k-th number that fits
  at 13 px spacing, always including the last.

## Pitfalls

- Sources always auto-scale: their drive signal is not comparable with surface
  heights, so the shared and fixed modes apply only to receivers.
- Add a kind label for every new source type in `draw()`.
- The recorder is keyed by object id; ids must stay unique (they are restored
  from saved state).
