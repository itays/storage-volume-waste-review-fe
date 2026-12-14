---

name: verify
description: Drive the storage volume waste review app (TanStack Start web UI plus its /api/volumes endpoints) the way an analyst does, on an isolated dev server, and capture proof. Use to confirm a change to the volume table, savings tier filter, volume drawer, review save, planned action, changed evidence, volume comparison, or the API works in the real app, under any DEMO_SCENARIO (normal, empty, load-error, save-error, slow) and at phone (390px) and laptop (1440px) widths.
---

# Verify the storage volume waste review app

One page (`/`) lists storage volumes with waste findings. The analyst filters by savings tier, opens a volume in a drawer, saves a one-time review note, records a planned action, and compares two selected volumes side by side. The server keeps everything in memory, seeded from `docs/volumes.json`: 12 volumes, 10 needing review. A server restart resets it.

Every helper lives in `.claude/skills/verify/scripts/` and runs from any directory. `S=.claude/skills/verify/scripts` below means that path from the repo root.

## Isolation rules

- Never drive port 3000 (the user's `bun run dev`) or 4173 (Playwright's e2e preview server). The helpers refuse both.
- Drive only instances that `launch.sh` started. Each one has a dir under `.verify/run/<port>/`, and `doctor.sh` checks that the port belongs to that pid and that the process runs from this checkout.
- `DEMO_SCENARIO` applies to the whole server process, so each scenario needs its own instance. Instances run side by side on ports 4310 and up.
- Each instance has its own in-memory store. Reviews saved in one instance never reach another instance or the user's session.
- Verify instances use their own Vite dep cache, `node_modules/.vite-verify`, so they never rewrite `node_modules/.vite` under the user's dev server. The TanStack devtools event bus falls back to a free port when 4206 is taken.

## Launch

```bash
S=.claude/skills/verify/scripts
$S/launch.sh                       # normal data, first free port from 4310
$S/launch.sh save-error            # or: empty | load-error | save-error | slow
$S/launch.sh slow --port 4320      # pick the port yourself
```

`launch.sh` runs `bun install` if `node_modules` is missing. It then starts `vite dev` on `127.0.0.1:<port>` with `--strictPort` and the scenario in `DEMO_SCENARIO` (unset for `normal`), and blocks until the app is usable. Usable means `GET /` serves the HTML with the title `Storage volume waste review`, and `GET /api/volumes` returns the status the scenario expects (500 for `load-error`, 200 for every other scenario). It prints `http://127.0.0.1:<port>` as the last stdout line and exits non-zero with the server log tail if startup fails. Startup normally takes 2 to 5 seconds. The first run after a dependency change takes longer while Vite optimizes deps.

To capture the URL and port:

```bash
url=$($S/launch.sh empty | tail -1); port=${url##*:}
```

There is no data dir or seeding step. The fixtures load at server start, and every new instance starts from the same 12 volumes.

## Doctor

Run this first whenever anything looks off. It is read-only.

```bash
$S/doctor.sh 4310     # one instance
$S/doctor.sh          # every instance under .verify/run
```

It checks that the recorded pid is alive and owns the port, runs from this checkout (with the short commit, plus `dirty` if tracked files changed), serves the app shell, and that `GET /api/volumes` matches the scenario. It prints the current totals and any error lines in `server.log`. Exit 0 means the instance is worth driving.

## Drive

### Scripted journeys (Playwright, the default)

```bash
$S/journeys.sh 4310                         # every journey tagged for this instance's scenario
$S/journeys.sh 4310 --project phone         # one width: laptop (1440x900) or phone (390x844, touch)
$S/journeys.sh 4310 --grep "tier"           # title filter, combined with the scenario tag
```

Journeys live in `.claude/skills/verify/journeys/*.verify.ts`. Every title carries a scenario tag (`@normal`, `@empty`, `@load-error`, `@save-error`, `@slow`), and `journeys.sh` runs only the tags that match the instance's scenario. To cover every scenario:

```bash
for sc in normal empty load-error save-error slow; do
  url=$($S/launch.sh "$sc" | tail -1); $S/journeys.sh "${url##*:}"
done
$S/stop.sh --all
```

Each UI journey runs in both projects (`laptop`, `phone`). API journeys run once, under `laptop`. `journeys/support.ts` holds the shared handles: `openApp` (navigate, then wait for hydration), `chooseTier`, `drawer`, `volumeRow`, `globalCounts`, `serverList` (server truth over HTTP), `snap` (screenshot to disk and the report), `settleAnimations` (wait for sheet transitions before a `snap`), and `expectNoPageHorizontalScroll`.

To prove new behavior, add a journey: a new `test(...)` in the matching file, or a new `*.verify.ts` file. Give it a scenario tag. Use the handles in `support.ts`, and assert both what the UI shows and what `serverList` returns. A journey that saves a review must use a volume that no other journey reviews in the same instance (see `REVIEW_TARGET` and `API_REVIEW_TARGET`). Otherwise the second review returns `409 already_reviewed`.

### Stable handles

| What                                | Handle                                                                                                                                                      |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Global counts                       | text `/\d+ volumes? · \d+ needs? review/`                                                                                                                   |
| Result count for the current filter | exact text `N volumes` / `1 volume` (an `aria-live` paragraph)                                                                                              |
| Tier filter                         | `combobox` named `Savings tier`, then `option` `All tiers` / `Major` / `Significant` / `Moderate` / `Minor`                                                 |
| Table                               | `table` named `Storage volumes`; `aria-busy="true"` while loading                                                                                           |
| Open a volume                       | `button` named exactly the volume name, or `button` `View details for <name>` (`View details for Unnamed volume vol-003` for an unnamed volume)             |
| Drawer                              | `dialog` named the volume name (`Unnamed volume` when the name is null)                                                                                     |
| Note field / save                   | label `Review note`; `button` `Save review` (`Saving review…` while pending)                                                                                |
| Drawer close                        | `button` `Close`, or the Escape key                                                                                                                         |
| Save outcome                        | text `Review saved.` ; alert `Review not saved` ; field error `Enter a review note.`                                                                        |
| Planned action                      | `region` `Planned action`; text `Plan: <action>` or `No plan recorded`, in the drawer and the row                                                           |
| Plan choice / save                  | `radio` `Keep` / `Resize` / `Migrate to gp3` / `Delete`; `button` `Save plan` (`Saving plan…`) / `Clear plan`                                               |
| Delete confirmation                 | `alertdialog` `Record Delete as the plan?`; `button` `Record Delete plan` / `Cancel`                                                                        |
| Plan outcome                        | text `Plan saved.` / `Plan cleared.` ; alert `Plan not saved` ; error `Choose a planned action.`                                                            |
| Compare selection                   | `checkbox` `Select <name> to compare` (`Select Unnamed volume vol-003 to compare`); bar text `1 of 2 selected` / `2 selected`; `button` `Compare` / `Clear` |
| Comparison                          | `dialog` `Compare volumes`; `table` `Volume comparison`, one `rowheader` per row label, one `cell` per volume                                               |
| Changed evidence                    | text `Evidence changed` in the row; in the drawer, text `Evidence changed since review`, `Changed since review`, `At review: <detail>`                      |
| Load failure                        | alert containing `Volumes couldn't be loaded`, with a `Retry` button                                                                                        |
| Empty data                          | text `No volumes to review`; empty tier: `No <Tier> volumes`                                                                                                |
| URL state                           | `?tier=<Tier>`; `All` removes the param                                                                                                                     |

### API

```bash
curl -s "$url/api/volumes?tier=Major"
curl -s -X POST "$url/api/volumes/vol-004/review" -H 'content-type: application/json' -d '{"note":"checked"}'
```

`features/volumes-api.md` has every status code. To record API proof outside a journey, `tee` each response into the run's evidence dir.

### Ad-hoc exploration

For a quick look that no journey covers yet, point `agent-browser` (or the Playwright MCP) at the instance URL. Promote anything you rely on as proof into a journey. An ad-hoc click leaves no trace and no rerunnable proof.

## Evidence

`journeys.sh` writes everything for one run to `.verify/evidence/<YYYYmmdd-HHMMSS>-<scenario>-port<port>/`:

- `report/`: the HTML report. Open it with `bunx playwright show-report <dir>/report`.
- `results.json`: machine-readable pass and fail results per journey and project.
- `artifacts/<journey>-<project>/`: named step screenshots (`review-saved.png`, `tier-Major.png`, and so on), `trace.zip` (every action with before and after DOM snapshots, plus network), and the final screenshot.
- API journeys attach every request's status and body as JSON in the report.
- `server.log`: the instance's log at the end of the run.

`stop.sh` also copies each instance's log to `.verify/evidence/server-logs/`. `.verify/` is gitignored.

Proof standards:

- Drive the real user path: the select, buttons, keyboard, and textarea. Never call internal setters or seed the store directly. Never use `page.route` mocks to fake a failure. The `DEMO_SCENARIO` server modes are the failure path.
- Capture the action and the resulting state. Take a `snap` before and after the step that matters, not only at the end.
- Verify side effects as well as the screen. After a save, `serverList` must show `reviewed: true` with the trimmed note, `needingReview` down by exactly one, and the tier and evidence unchanged. After a failed save, the server list must equal its earlier value.
- Cover both widths for UI changes. At 390px the page must not scroll sideways, and the table scrolls inside its card.
- Report a journey that fails because of the app as a finding. Do not loosen the assertion until it passes.

## Cleanup

```bash
$S/stop.sh 4310            # the instances you started
$S/stop.sh --all           # every instance under .verify/run
```

`stop.sh` kills only the pid or process group recorded by `launch.sh`, never by process name. It copies the server log to `.verify/evidence/server-logs/`, removes `.verify/run/<port>/`, and confirms the port is free. It never deletes `.verify/evidence/`. Run it after every run, including failed runs. If `doctor.sh` reports a stale instance (the process died), `stop.sh <port>` clears its dir.

## Helpers

| Script                                              | Use                                                                     |
| --------------------------------------------------- | ----------------------------------------------------------------------- |
| `scripts/launch.sh [scenario] [--port N]`           | Start an isolated instance and wait until it is usable. Prints the URL. |
| `scripts/doctor.sh [port]`                          | Read-only health check of one or all instances.                         |
| `scripts/journeys.sh PORT [--project P] [--grep T]` | Run the scenario's journeys and write evidence.                         |
| `scripts/stop.sh PORT...\|--all`                    | Tear down instances. Keeps the evidence.                                |
| `scripts/vite.verify.config.ts`                     | The repo Vite config plus a private `cacheDir`. Used by `launch.sh`.    |
| `playwright.verify.config.ts`                       | Journey config: laptop and phone projects, tracing on, no web server.   |

## Feature map

`features/README.md` indexes the user-facing features, with one recipe file per feature. A proof is complete only when it covers every entry point that the feature file lists.
