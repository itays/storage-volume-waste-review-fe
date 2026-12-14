# Storage volume waste review verification map

This directory is the maintained source for verifying the app's user-facing behavior. Read this index before you drive the app, then use the matching feature file as the recipe. `../SKILL.md` covers launch, doctor, evidence, and cleanup.

## Baseline preconditions

- Start an instance with `.claude/skills/verify/scripts/launch.sh <scenario>`. It listens on `http://127.0.0.1:<port>`, port 4310 or higher.
- Use a fresh instance for each run. The store lives in memory, starts at 12 volumes with 10 needing review, and never resets while the server runs.
- `doctor.sh <port>` exits 0 before every run.
- Never drive port 3000 or 4173, or any port without a `.verify/run/<port>/` dir.

## Fixture facts the journeys rely on

| ID      | Name                                   | Tier        | Arrives reviewed | Notable                                                            |
| ------- | -------------------------------------- | ----------- | ---------------- | ------------------------------------------------------------------ |
| vol-001 | analytics-scratch-01                   | Major       | no               | Laptop review target                                               |
| vol-002 | ml-training-cache                      | Major       | no               | Phone review target                                                |
| vol-003 | null (shows `Unnamed volume`)          | Major       | no               | `lastAttached` is null; compare target                             |
| vol-004 | orders-db-data                         | Significant | no               |                                                                    |
| vol-005 | legacy-app-root                        | Significant | no               | Drawer facts journey                                               |
| vol-006 | Finance Reconciliation Batch Staging … | Significant | yes              | Very long name, `Plan: Resize`, `Evidence changed`; compare target |
| vol-008 | logs-archive                           | Moderate    | no               | Laptop plan target                                                 |
| vol-009 | null                                   | Moderate    | yes              |                                                                    |
| vol-010 | staging-redis                          | Moderate    | no               | Phone plan target                                                  |
| vol-011 | dev-sandbox-02                         | Minor       | no               | `owner` is null                                                    |
| vol-012 | jenkins-agent-root                     | Minor       | no               | API review target                                                  |

Tier sizes: Major 3, Significant 4, Moderate 3, Minor 2.

## Scenario coverage

| Scenario     | Journeys                                                                                                              |
| ------------ | --------------------------------------------------------------------------------------------------------------------- |
| `normal`     | volume-table, tier-filter, volume-drawer, review-save, planned-action, changed-evidence, compare-volumes, volumes-api |
| `empty`      | volume-table (empty state), volumes-api                                                                               |
| `load-error` | volume-table (error and retry), volumes-api                                                                           |
| `save-error` | review-save (failure keeps the note), planned-action (failure keeps the selection), volumes-api                       |
| `slow`       | volume-table (skeletons), review-save (pending button), volumes-api (timing)                                          |

## Driving conventions

- Navigate with `openApp(page, path)`, not `page.goto`. The page server-renders skeletons and hydrates later, so a click before hydration does nothing.
- Use ARIA roles and accessible names from the handle table in `../SKILL.md`. Do not use CSS classes, which are Tailwind utilities and change often.
- Read server truth with `serverList(request, tier)` and compare it with what the UI shows.
- A journey that saves a review uses its own volume. Saved reviews are permanent until the instance restarts.

## Proof and skip reporting

- Capture the user action and the resulting state with `snap` at each step that matters.
- Mutation proof includes a second, read-only view: the server list, and the UI after a reload.
- Each result in `results.json` names the journey title (with its scenario tag) and the project (width).
- If a fixture lacks a precondition a journey needs, report the journey as failed and name the missing precondition. Never verify an entry point through a different path and report it as covered.

## Feature entry contract

Each feature file starts with an H1 title and one paragraph that describes the user-visible behavior. It then has exactly four H2 sections, in this order: `Sub-features`, `How to get to it (user POV)`, `Driving it with Playwright journeys`, and `Gotchas`.

## Features

- [Volume table](./volume-table.md): the list, global counts, the unnamed-volume display, and the loading, empty, and load-error states.
- [Savings tier filter](./tier-filter.md): filtering, URL state, deep links, unknown tiers, and global counts while filtered.
- [Volume drawer](./volume-drawer.md): opening from either button, facts and evidence, missing data, already-reviewed volumes, and focus return.
- [Review save](./review-save.md): validation, a successful save with server-side effects, persistence across reload, save failure, and the pending state.
- [Planned action](./planned-action.md): recording, changing and clearing a plan, the Delete confirmation, the table's plan line, and save failure.
- [Changed evidence](./changed-evidence.md): the `Evidence changed` row marker, the drawer callout, changed, new and removed items, and the unchanged tier.
- [Compare volumes](./compare-volumes.md): selecting two volumes, the compare bar, the side-by-side sheet at both widths, focus return, and clearing on a tier change.
- [Volumes API](./volumes-api.md): `GET /api/volumes` and `POST /api/volumes/:volumeId/review`, with every status code and scenario.
