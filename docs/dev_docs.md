# Developer documentation

How the Ripple Tank Simulator is built, and how it is developed. For what the
software does, see the [user manual](USER_MANUAL.md). For who may change what,
see [instructions.md](instructions.md) and [CLAUDE.md](CLAUDE.md).

## The DevDocs folder

| Document | Contents |
|---|---|
| [DevDocs/design_philosophy.md](DevDocs/design_philosophy.md) | The principles behind the design: physics first, no build step, readable interface, measured claims. |
| [DevDocs/design_process.md](DevDocs/design_process.md) | How features are designed and checked, and the record of the major design decisions with their measurements. |
| [DevDocs/code_explanations/](DevDocs/code_explanations/README.md) | The code, explained: an [overview](DevDocs/code_explanations/README.md) (architecture, load order, data flow, the frame loop), then one detailed document per source file, in a folder tree that mirrors the source tree. |
| [DevDocs/update_notes.md](DevDocs/update_notes.md) | Notes for every stable pushed commit, newest first. |

## Repository and branches

| Branch | Purpose | Who writes to it |
|---|---|---|
| `main` | Stable releases. | The owner; Claude only for actions the owner asks for. |
| `development_claude` | Day-to-day development by Claude. Merged into `main` by the owner when stable. | The owner and Claude. |
| `issue-<n>-<description>` | Work by other contributors, one issue per branch, merged through pull requests. | The contributor. |

## The development cycle

1. **Request.** A change starts as a request from the owner, or as an issue
   from another contributor. Ideas not yet scheduled live in
   [brainstorming.md](brainstorming.md).
2. **Design.** Fit the change into the existing structure (see
   [code explanations](DevDocs/code_explanations/README.md)). For physics, decide
   first how it will be measured.
3. **Build.** Small, readable changes; plain scripts; no new dependencies.
4. **Verify.** Run the test suite and add tests for the change (see
   *Testing* below). Fix anything that fails, then check again.
5. **Document.** Update the user manual, the matching per-file documents in
   the code explanations, the design process record and the update notes in
   the same push. If the change implements an idea from
   [brainstorming.md](brainstorming.md), remove it from there; if an idea is
   rejected, move it to [abandoned_ideas.md](abandoned_ideas.md) with the
   reason.
6. **Push.** To `development_claude` (Claude) or to an issue branch with a pull
   request (other contributors).
7. **Release.** The owner merges `development_claude` into `main` when a set of
   changes is stable.

### What counts as a stable commit

A commit is stable when it is pushed and:

- the whole test suite passes (`node tests/run.js`);
- the page loads with no console errors;
- the new or changed feature has been exercised in a browser, in both themes
  if it is visible;
- physics changes have been measured and the numbers recorded;
- earlier features it could affect have been re-checked;
- the documentation is updated.

Each stable push gets an entry in [update_notes.md](DevDocs/update_notes.md).
Write the entry in the same commit; identify it by date and commit title,
since the hash is not known until after committing.

## Running locally

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000`. Opening `index.html` directly from disk
also works. There is nothing to build or install.

## Testing

The automated tests live in [`tests/`](../tests/README.md). Run them all from
the repository root with

```bash
node tests/run.js
```

or pick suites (`unit`, `physics`, `regression`, `browser`, `stress`) and
filter with `--grep <regex>`. The Node suites need only Node 18+; the browser
suites need Playwright with Chromium (`cd tests && npm install && npx
playwright install chromium`). The simulator itself stays dependency-free:
Playwright is used only by the tests.

| Suite | What it covers |
|---|---|
| `unit` | Model functions in Node: objects and schemas, rasterising every obstacle × material × reflectivity, curve geometry, waveforms, far-field helpers, every preset. |
| `physics` | Measured against theory in Node: wave speed, Doppler (source and mirror), partial reflection, far-field patterns, stability. |
| `regression` | One test per reported bug, each shown to fail before its fix. |
| `browser` | The page from `file://` in headless Chromium: workspaces, presets, views, themes, menus, drawing tools, editing, shortcuts, ribbon, saved state and presets, the live beam pattern, the contrast audit. |
| `stress` | Property fuzzing, crowded scenes, extreme tanks and wave speeds, bad input in every Properties box, 500 random UI actions. |

What is expected of a change:

- **A bug fix** comes with a regression test that fails without the fix.
- **A feature** comes with tests in every suite it touches. Physics is
  measured (state the theory and tolerance in the test).
- **Before pushing**, the whole suite passes. If a test fails, find out why;
  do not loosen a tolerance or skip a test to get a pass.

Exploratory checks (one-off measurements, screenshots to look at) can still
be done with throwaway scripts outside the repository; anything worth
keeping becomes a test. A minimal Node harness:

```js
const { RT, scene } = require('./tests/lib/load');
const sim = scene(400, 250, [RT.objects.create('point', 100, 125, { freq: 15 })]);
for (let i = 0; i < 1200; i++) sim.step();
console.log(sim.sample(200, 125));
```

Run that as a file, not with `node -e`: a top-level `const RT` in an `-e`
script hides the global `RT` from the loaded scripts.

For WebGL in headless Chromium, launch with `--use-gl=angle
--use-angle=swiftshader --enable-unsafe-swiftshader` (`tests/lib/browser.js`
does). `localStorage` works from `file://` in Chromium, so saved state is
tested that way too.

## Conventions

- **Code**: plain scripts sharing the `RT` namespace; each file wrapped in an
  IIFE; two-space indent; single quotes; comments explain why, not what.
- **Units**: one cell is 1 mm; positions in cells with y pointing down; angles
  stored in radians, shown in degrees.
- **Commits**: a short title line ("Ripple tank: laser source" style or a plain
  imperative), then what changed and why.
- **Docs**: Markdown, sentence-case headings, tables for reference material.
