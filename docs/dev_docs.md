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
4. **Verify.** See *Testing* below. Fix anything that fails, then check again.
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

There is no automated test suite in the repository yet. Changes so far were
checked with throwaway scripts kept outside the repository, in three kinds:

1. **Physics harnesses (Node).** Load the scripts in page order into a global
   context, then build a tank and step the solver directly:

   ```js
   global.window = global;
   const fs = require('fs');
   for (const f of ['core/constants.js', 'core/math.js', 'core/simulation.js',
                    'ui/themes.js', 'model/objects.js'])
     eval(fs.readFileSync('js/' + f, 'utf8'));
   const sim = new RT.Simulation(400, 250);
   RT.objects.setTank(400, 250);
   const objs = [RT.objects.create('point', 100, 125, { freq: 15 })];
   RT.objects.rasterize(sim, objs);
   RT.objects.buildElements(sim, objs);
   for (let i = 0; i < 1200; i++) sim.step();
   console.log(sim.sample(200, 125));
   ```

   Typical measurements: steady-state amplitude at a probe (a DFT over the last
   second), reflection from an edge or obstacle (the probe signal minus the
   same run in a much larger tank where no echo returns), beam widths (second
   moment of the amplitude profile), and equivalence with a previous solver
   version. `ui/themes.js` must be loaded, because objects take their colours
   from the theme.

2. **Browser checks (Playwright, headless Chromium).** Load the page, drive it
   through `RT.app` and real mouse and keyboard events, listen for page errors,
   and take screenshots to look at. For WebGL in headless Chromium, launch with
   `--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader`.
   Features that use `localStorage` (saved state) need the page served over
   `http://`, not `file://`.

3. **Contrast audit.** In the White & Red theme, walk every visible text element,
   compute its contrast against its background and its font size, and flag
   anything under 4.5:1 or 12 px.

Adding these as a `tests/` folder is a sensible next step.

## Conventions

- **Code**: plain scripts sharing the `RT` namespace; each file wrapped in an
  IIFE; two-space indent; single quotes; comments explain why, not what.
- **Units**: one cell is 1 mm; positions in cells with y pointing down; angles
  stored in radians, shown in degrees.
- **Commits**: a short title line ("Ripple tank: laser source" style or a plain
  imperative), then what changed and why.
- **Docs**: Markdown, sentence-case headings, tables for reference material.
