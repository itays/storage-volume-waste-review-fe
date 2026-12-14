# Storage volume waste review

A one-screen review page for a cloud cost analyst. The analyst filters storage volumes by savings tier, inspects the waste evidence for a volume, and records a one-time review note. A review records human attention only. It keeps the finding, savings tier and evidence, and changes nothing in AWS. The analyst can also record a planned action (Keep, Resize, Migrate to gp3, or Delete) for any volume. A plan is a note of intent. It does not mark the volume reviewed, keeps its tier, and changes nothing in AWS. When a reviewed volume's evidence changes after its review, the table marks it `Evidence changed`, and the drawer shows each change next to what the analyst saw at review time. The savings tier stays as it is. To weigh two volumes against each other, the analyst selects them in the table and opens a side-by-side comparison. Each volume keeps its own savings tier, evidence and estimated savings. The comparison adds no score and no combined tier or total.

Built with TanStack Start, TanStack Query, TanStack Table and shadcn/ui on Base UI.

## Run it

```bash
bun install
bun run dev          # http://localhost:3000
```

Reviews and plans live in server memory. They survive a browser refresh and reset when the server restarts.

## API

All reads, filtering, totals, validation and writes run on the server (`src/server/volume-store.ts`, served by the route handlers in `src/routes/api/`).

| Request                                                                                                           | Success                                                                                                                                                   | Errors                                                                                 |
| ----------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `GET /api/volumes?tier=All\|Major\|Significant\|Moderate\|Minor`                                                  | `200` with `{ volumes, totals }`. `totals` counts every volume, whatever the filter. A missing `tier` means `All`. Each volume carries `evidenceChanges`. | `400 invalid_tier`                                                                     |
| `POST /api/volumes/:volumeId/review` with `{ "note": string }`                                                    | `200` with the updated volume                                                                                                                             | `400 invalid_json`, `422 invalid_note`, `404 volume_not_found`, `409 already_reviewed` |
| `PUT /api/volumes/:volumeId/plan` with `{ "action": "Keep" \| "Resize" \| "Migrate to gp3" \| "Delete" \| null }` | `200` with the updated volume. `null` clears the plan. Sending the same body again gives the same result.                                                 | `400 invalid_json`, `422 invalid_plan`, `404 volume_not_found`                         |

The server trims the note and accepts 1 to 500 characters. A plan can be set, changed or cleared at any time, before or after the review, and changes only `plannedAction`. Every error body has the shape `{ "error": { "code", "message" } }`.

`evidenceChanges` lists how a reviewed volume's evidence differs from the evidence saved with its review. Items match by title, and each entry is `{ "kind": "added", "title", "detail" }`, `{ "kind": "changed", "title", "detail", "detailAtReview" }` or `{ "kind": "removed", "title", "detailAtReview" }`, where `detail` is the current detail. The list is empty for an unreviewed volume and right after a review. It never changes the tier, finding or savings.

```bash
curl -s "localhost:3000/api/volumes?tier=Major"
curl -s -X POST localhost:3000/api/volumes/vol-001/review \
  -H "content-type: application/json" -d '{"note":"   "}'
curl -s -X PUT localhost:3000/api/volumes/vol-001/plan \
  -H "content-type: application/json" -d '{"action":"Delete"}'
```

## Demo scenarios

In the default data, vol-006 was reviewed when its IOPS peak was 1,450, and the peak has since risen to 7,900. It is the one volume marked `Evidence changed`. Its tier is still Significant.

Set `DEMO_SCENARIO` when you start the server to show a request state:

| Value        | Effect                                                                                   |
| ------------ | ---------------------------------------------------------------------------------------- |
| `empty`      | The server serves an empty dataset.                                                      |
| `load-error` | `GET /api/volumes` returns `500`.                                                        |
| `save-error` | `POST /api/volumes/:volumeId/review` and `PUT /api/volumes/:volumeId/plan` return `500`. |
| `slow`       | Every route waits about 1.5 seconds before it responds.                                  |

```bash
DEMO_SCENARIO=slow bun run dev
```

When the variable is unset, the app behaves normally.

## Testing

Unit and component tests use Vitest with React Testing Library (jsdom).

```bash
bun run test        # run once
bun run test:watch  # watch mode
```

Put tests next to the code under `src/` as `*.test.ts(x)` or `*.spec.ts(x)`. Shared setup (jest-dom matchers, cleanup) lives in `src/test/setup.ts`.

### End-to-end

Browser tests use Playwright and live in `e2e/` as `*.e2e.ts`. Playwright builds the app and serves it with `vite preview` on `http://127.0.0.1:4173` (reused locally if already running).

```bash
bunx playwright install chromium  # once: download the browser
bun run test:e2e                  # all e2e tests (Chromium)
bun run test:e2e:smoke            # @smoke tests only (what CI runs)
bun run test:e2e:headed           # watch the browser
bun run test:e2e:ui               # Playwright UI mode
```

Reports go to `playwright-report/`; traces and screenshots of failures go to `test-results/`.

The tests share the server's in-memory store, so they run serially and each one reviews or plans a different volume. They expect fresh fixture data. If a preview server from an earlier run is still listening on port 4173, Playwright reuses it, so stop it first.

## CI

`.github/workflows/ci.yml` runs Biome, typecheck, unit tests, the production build, a check that the build left no generated-file changes, then the Chromium smoke suite. Failure diagnostics are uploaded as the `playwright-diagnostics` artifact.

## Linting and formatting

[Biome](https://biomejs.dev) handles formatting, linting, import sorting, and Tailwind class sorting (config in `biome.json`).

```bash
bun run check          # format + lint + imports, read-only
bun run check --write  # apply safe fixes
```

A Husky pre-commit hook runs Biome on staged files (via lint-staged), then `typecheck` and `test`.
