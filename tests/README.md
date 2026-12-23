# Tests

Automated checks for the Ripple Tank Simulator: the model and solver in Node,
the physics against theory, the page in a real (headless) browser, stress
tests, and a regression test for every bug that was reported.

The simulator itself still has no dependencies and no build step. Only the
browser tests need [Playwright](https://playwright.dev) with Chromium.

## Running

From the repository root:

```bash
node tests/run.js
```

Pick suites by name, or filter tests with a regular expression:

```bash
node tests/run.js unit regression
```

```bash
node tests/run.js browser --grep "Paths|pen"
```

The exit code is 0 only when every selected test passes. Each test prints its
time and, for measurements, the numbers it got (for example
`R 50.2 %, T 49.8 %`).

### First time on a new machine

The Node suites (unit, physics, Node stress tests) need only Node 18 or later.
For the browser suites:

```bash
cd tests && npm install && npx playwright install chromium
```

## Suites

| Folder | What it checks | Needs | Time |
|---|---|---|---|
| `unit/` | Model functions: object creation and schemas, rasterising every obstacle × material × reflectivity, curve-array geometry, pen and freehand drawings, waveforms and chirps, far-field start and contour, lobe finding, every preset builds and runs. | Node | ~10 s |
| `physics/` | The solver against theory: f × λ = c at several wave speeds, Doppler shift of a moving source and of a moving mirror, partial reflection and transmission, far-field patterns of a point source and steered arrays, long-run stability. | Node | ~3 min |
| `regression/` | One test per reported bug, each shown to fail on the code before its fix. | Browser | ~30 s |
| `browser/` | The page from `file://`: every preset of every workspace, every view and theme, every menu and submenu, keyboard use, drawing every object with the mouse, edit tools, shortcuts, snapping, ribbon controls, saved state, presets (browser and file), Restore defaults, the live beam pattern, and the contrast audit. | Browser | ~4 min |
| `stress/` | Fuzzing every property of every object type at its limits and at random; 150-object scenes; the largest and smallest tanks; extreme wave speeds and frequencies; typing bad values into every Properties box; 500 random UI actions. | Node + browser | ~4 min |

## How the tests are built

- `run.js` loads every `*.test.js` file of the chosen suites, then runs the
  tests in order. A test is `test(name, fn, { timeout })`; `fn` may be async.
- `lib/harness.js`: `test`, `near(a, b, tol)`, `allFinite(array)`, a seeded
  random generator `rng(seed)` (stress tests repeat exactly), and `note()` to
  print a measurement next to the result.
- `lib/load.js` loads the non-DOM scripts (`js/core`, `js/model`, themes,
  presets) into Node in page order, so `RT` is the same as in the page.
  `scene(W, H, objects)` builds a ready simulation.
- `lib/measure.js`: run a scene with probes, frequency from zero crossings,
  wavelength along a row, phasors at a frequency.
- `lib/browser.js`: `withPage(fn)` opens `index.html` from `file://` in a
  fresh browser context (empty `localStorage`). It fails the test on any page
  error or console error, and if the animation loop caught an error
  (`RT.app.lastError`). Helpers: `h.menu('Create', 'Paths', 'Pen')` walks the
  menus, `h.at(x, y)` turns tank millimetres into page pixels, `h.frames(n)`
  waits for animation frames.

## Adding tests

- Every bug fix gets a test in `regression/` that fails without the fix
  (check by stashing the fix and running it).
- Every new feature gets tests in the suites it touches: model logic in
  `unit/`, measured physics in `physics/` with the theory in the test name,
  interface in `browser/`.
- Physics tolerances are set from the measured accuracy, recorded in
  `docs/DevDocs/design_process.md`. Do not widen one to make a test pass:
  find out why it moved.
- Keep tests deterministic: seeded randomness, fixed scenes, no wall-clock
  dependence beyond timeouts.
