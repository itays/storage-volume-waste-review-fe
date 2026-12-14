# Storage volume waste review

A one-screen review page for a cloud cost analyst. The analyst filters storage volumes by savings tier, inspects the waste evidence for a volume, and saves a one-time review note. A review records attention only. It keeps the finding, savings tier and evidence, and changes nothing in AWS.

Built with TanStack Start, TanStack Query, TanStack Table, and shadcn/ui on Base UI. The brief is in [`docs/candidate-brief.md`](docs/candidate-brief.md).

## Run it locally

Prerequisites:

- Bun 1.4.4, the version that CI pins in `.github/workflows/ci.yml`.
- Node.js LTS. Vite runs on Node, and CI uses `lts/*`.

```bash
bun install
bun run dev
```

Open http://localhost:3000.

Reviews and plans live in server memory. They survive a browser refresh and reset when the server restarts.

### Demo scenarios

Start the server with `DEMO_SCENARIO` set to show a request state. When the variable is unset, the app behaves normally.

| Value        | Effect                                                                                   |
| ------------ | ---------------------------------------------------------------------------------------- |
| `empty`      | The server serves an empty dataset.                                                      |
| `load-error` | `GET /api/volumes` returns `500`.                                                        |
| `save-error` | `POST /api/volumes/:volumeId/review` and `PUT /api/volumes/:volumeId/plan` return `500`. |
| `slow`       | Every route waits about 1.5 seconds before it responds.                                  |

```bash
DEMO_SCENARIO=save-error bun run dev
```

## Required behavior

The table maps each item in the brief's "Required implementation" and "Required behavior" sections to the code.

| Brief item            | How the app meets it                                                                                                                                                                                                                                             |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Table columns         | The table shows volume name, region, savings tier, finding, and review status (`src/components/waste-review/volume-table.tsx`).                                                                                                                                  |
| Long text and nulls   | Long text wraps on wide screens and truncates on narrow ones. A null name shows "Unnamed volume" with the ID, a null owner shows "Unknown owner", and a null last-attached date shows "Not available".                                                           |
| Keyboard and labels   | Every control is a button, checkbox, radio, or select that works from the keyboard. The note field has a visible label. The drawer takes focus when it opens and returns focus to the opener when it closes.                                                     |
| Backend               | Route handlers in `src/routes/api/` serve the fixtures. Reads, filtering, totals, validation, and writes run in `src/server/volume-store.ts`.                                                                                                                    |
| Storage               | An in-memory store holds reviews and plans. A refresh keeps them. A server restart resets them.                                                                                                                                                                  |
| Tier filter           | The filter starts on **All tiers** and offers Major, Significant, Moderate, and Minor. The tier is a URL parameter (`?tier=Major`). The server filters and keeps fixture order.                                                                                  |
| Counts                | The header shows server totals for all volumes, whatever the filter. The table count shows the filtered rows. The initial counts are 12 volumes, 10 needing review, 3 Major, 4 Significant, 3 Moderate, and 2 Minor.                                             |
| Drawer                | The drawer starts closed. The volume name and the details icon open it. It shows every field the brief lists, with the last-attached date in UTC.                                                                                                                |
| Unsaved note          | Closing the drawer or opening another volume resets the note field.                                                                                                                                                                                              |
| Review validation     | The server trims the note and accepts 1 to 500 characters. It rejects a missing, non-string, blank, or overlong note (`422`), an unknown volume ID (`404`), a repeat review (`409`), and a body that is not JSON (`400`). The drawer shows the server's message. |
| Review result         | A review sets `reviewed` and the trimmed `reviewNote`. Tier, finding, savings, and evidence stay as they were. A reviewed volume stays in the table and shows its saved note, with no edit action.                                                               |
| After a save          | The table row, the drawer, and the needing-review count update at once. Tier counts stay the same.                                                                                                                                                               |
| Loading, empty, error | Skeleton rows show while data loads. An empty dataset and an empty tier each have their own message. A failed load shows an error with a **Retry** button.                                                                                                       |
| Saving                | **Save review** is disabled while a save runs. A failed save keeps the note and the unreviewed status, shows an error, and allows another try.                                                                                                                   |

The store also keeps a copy of the evidence at review time. The changed-evidence follow-up uses that copy. The API does not return it.

## Follow-up tasks

### Record a planned action

- The drawer has a **Planned action** section with four options: Keep, Resize, Migrate to gp3, and Delete. The table and the drawer show "No plan recorded" until the analyst saves a plan.
- A plan is separate from the review. Saving a plan does not mark the volume reviewed and keeps its tier. The drawer confirms "Plan saved. Nothing changed in AWS."
- The analyst can change or clear a plan at any time, before or after the review.
- Delete asks for confirmation first. The dialog states that the volume is not deleted and that nothing changes in AWS.

![The drawer for legacy-app-root after a review, with Migrate to gp3 saved as the plan](docs/screenshots/planned-action.png)

![The confirmation dialog that opens before a Delete plan is saved](docs/screenshots/planned-action-delete.png)

### Track changed evidence

- The server compares the evidence saved with each review against the current evidence and returns the difference as `evidenceChanges`.
- The table marks the volume **Evidence changed** under its review status.
- The drawer shows a callout and labels each evidence item as changed, new, or no longer reported. A changed item shows its detail at review time under the current detail.
- The savings tier does not change, and the callout says so. In the fixtures, vol-006 was reviewed when its IOPS peak was 1,450. The peak is now 7,900.

![The table, where the vol-006 row shows Reviewed and Evidence changed](docs/screenshots/changed-evidence-table.png)

![The vol-006 drawer with the Evidence changed since review callout and the IOPS headroom item at review time](docs/screenshots/changed-evidence-drawer.png)

### Compare volumes

- Each table row has a checkbox. A bar under the table shows the selection. **Compare** is enabled when two volumes are selected. The other checkboxes are then disabled. **Clear** and a tier change empty the selection.
- The comparison sheet shows the two volumes in columns. The rows start with savings tier, estimated monthly savings, and monthly cost, and end with review status and evidence.
- Each volume keeps its own tier, evidence, and estimated savings. The sheet adds no score, combined tier, or total.
- On a narrow screen, each row label moves above its two values, so the volumes stay side by side.

![Two volumes selected, with the compare bar under the table](docs/screenshots/compare-bar.png)

![The comparison sheet for analytics-scratch-01 and vol-006](docs/screenshots/compare-volumes.png)

## Verification and demonstration

To show a successful review, open **legacy-app-root**, enter a note, and select **Save review**. The row shows **Reviewed**, and the header drops to 9 volumes needing review.

To show a rejected invalid request, send a blank note:

```bash
curl -s -w '\n%{http_code}\n' -X POST localhost:3000/api/volumes/vol-001/review \
  -H "content-type: application/json" -d '{"note":"   "}'
# {"error":{"code":"invalid_note","message":"Enter a review note."}}
# 422
```

The drawer shows the same message when the analyst saves a blank note. To show a failed save, start the server with `DEMO_SCENARIO=save-error`.

The automated checks are:

- `bun run test` runs the unit and component tests, including the store's validation rules in `src/server/volume-store.test.ts`.
- `bun run test:e2e:smoke` runs the "review a volume end to end" browser test in `e2e/waste-review.e2e.ts`.

## API

| Request                                                                                                           | Success                                                                                                                                                   | Errors                                                                                 |
| ----------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `GET /api/volumes?tier=All\|Major\|Significant\|Moderate\|Minor`                                                  | `200` with `{ volumes, totals }`. `totals` counts every volume, whatever the filter. A missing `tier` means `All`. Each volume carries `evidenceChanges`. | `400 invalid_tier`                                                                     |
| `POST /api/volumes/:volumeId/review` with `{ "note": string }`                                                    | `200` with the updated volume                                                                                                                             | `400 invalid_json`, `422 invalid_note`, `404 volume_not_found`, `409 already_reviewed` |
| `PUT /api/volumes/:volumeId/plan` with `{ "action": "Keep" \| "Resize" \| "Migrate to gp3" \| "Delete" \| null }` | `200` with the updated volume. `null` clears the plan. Sending the same body again gives the same result.                                                 | `400 invalid_json`, `422 invalid_plan`, `404 volume_not_found`                         |

Every error body has the shape `{ "error": { "code", "message" } }`.

Each `evidenceChanges` entry matches evidence items by title and has one of these shapes:

- `{ "kind": "added", "title", "detail" }`
- `{ "kind": "changed", "title", "detail", "detailAtReview" }`
- `{ "kind": "removed", "title", "detailAtReview" }`

`detail` is the current detail. The list is empty for an unreviewed volume and right after a review.

## Testing

Unit and component tests use Vitest with React Testing Library in jsdom. They live next to the code under `src/` as `*.test.ts(x)`. Shared setup is in `src/test/setup.ts`.

```bash
bun run test        # run once
bun run test:watch  # watch mode
```

### End-to-end

Browser tests use Playwright and live in `e2e/` as `*.e2e.ts`. Playwright builds the app and serves it with `vite preview` on `http://127.0.0.1:4173`.

```bash
bunx playwright install chromium  # once, to download the browser
bun run test:e2e                  # all e2e tests
bun run test:e2e:smoke            # @smoke tests only, as in CI
bun run test:e2e:headed           # show the browser
bun run test:e2e:ui               # Playwright UI mode
```

The tests share the server's in-memory store, so they run serially and expect fresh fixture data. Locally, Playwright reuses a server that already listens on port 4173. Stop any earlier preview server first. Reports go to `playwright-report/`, and failure traces go to `test-results/`.

## CI

`.github/workflows/ci.yml` runs Biome, the typecheck, the unit tests, and the production build. It then fails if the build changed a generated file, and runs the Chromium smoke suite. On failure it uploads the `playwright-diagnostics` artifact.

## Linting and formatting

[Biome](https://biomejs.dev) formats, lints, and sorts imports and Tailwind classes. The config is in `biome.json`.

```bash
bun run check          # read-only check
bun run check --write  # apply safe fixes
```

A Husky pre-commit hook runs Biome on staged files through lint-staged, then `typecheck` and `test`.
