# Contributor instructions

These rules apply to every contributor to `tahmeedKENJI/Ripple_Tank_Simulator`,
and to every AI agent or tool working on a contributor's behalf. An agent
follows the same rules as the person who runs it, and that person is
responsible for what the agent does.

Claude sessions started by the owner have their own, wider rules in
[CLAUDE.md](CLAUDE.md).

## Who may change what

| Who | `main` | `development_claude` | Other branches |
|---|---|---|---|
| Owner (**tahmeedKENJI**) | Full access | Full access | Full access |
| Claude, in sessions the owner starts | **Limited**: only a specific action the owner asks for in that session (see [CLAUDE.md](CLAUDE.md)) | Full access: the default working branch | Only when the owner asks |
| Everyone else, and their agents | **No direct pushes** | **No direct pushes** | Their own issue branches only (see below) |

"Everyone else" includes other people's AI agents, bots, automation, and
Claude or other assistant sessions that the owner did not start.

Nobody except the owner merges pull requests into `main`.

## How everyone else contributes

Every change goes through an issue, a branch made from that issue, and a pull
request. No exceptions, including documentation and one-line fixes.

1. **Open an issue** describing the bug or the proposed change: what, why, and
   how you will check it. Wait for the owner to acknowledge it before starting
   large work.
2. **Create a branch from the issue.** Use the issue page's *Create a branch*
   link, or branch from the latest `main` yourself. Name it
   `issue-<number>-<short-description>`, for example
   `issue-12-fix-scope-labels`. One issue per branch.
3. **Commit on that branch only.** Keep commits focused, with messages that say
   what changed and why. If an agent wrote a commit, say so in the message (for
   example a `Co-Authored-By:` line naming the tool).
4. **Open a pull request** from your branch into `main` (or into the branch
   the issue names). Link the issue in the description (`Closes #12`), say
   what changed and how you tested it, and include screenshots for visible
   changes. The test suite (`node tests/run.js`, see
   [tests/README.md](../tests/README.md)) must pass, and a bug fix must add
   a regression test.
5. **The owner reviews and merges.** Address review comments with new commits
   on the same branch. Do not merge your own pull request.

Never:

- push to `main` or `development_claude`, or open a pull request whose base is
  `development_claude` unless the owner asks for it;
- force-push, rewrite history or delete branches you did not create;
- commit secrets, credentials, personal data, build artifacts, screenshots
  from test runs or files unrelated to the simulator.

## Working on the code

- Read [dev_docs.md](dev_docs.md) first: it explains the development process,
  the code and the design philosophy.
- Keep the project dependency-free and build-free: plain HTML, CSS and
  JavaScript that runs from `file://`. Discuss any new dependency in an issue
  first. (Playwright, in `tests/package.json`, is used only by the tests.)
- Every visible feature must be described in the
  [user manual](USER_MANUAL.md). Update it in the same pull request.
- Physics changes need numbers: say what you measured (for example reflection
  percentages or beam widths) and how. See
  [DevDocs/design_process.md](DevDocs/design_process.md).
- Check both themes (Midnight and White & Red) for visual changes, and keep
  White & Red text at 4.5:1 contrast and at least 12 px.
- Open the page and check the browser console shows no errors before you ask
  for review.

## Recommended repository settings (for the owner)

These rules are written down, but GitHub only enforces them if branch
protection is set up. Suggested settings, under *Settings → Branches*:

- `main`: require a pull request before merging, and restrict who can push to
  the owner (plus Claude's access only as the owner grants it).
- `development_claude`: restrict who can push to the owner and Claude.
- Disallow force-pushes and deletion on both.
