# Volume table

The page lists every storage volume with a waste finding: name, region, savings tier, finding, and review status. Above the table, the page shows global counts ("12 volumes · 10 need review"). While data loads, the table shows skeleton rows. With no data, it shows an empty state. When loading fails, it shows an error with a Retry button.

## Sub-features

- `table-list` shows one row per volume, in fixture order, with six columns.
- `table-counts` shows global counts and a result count that match the server.
- `table-unnamed` shows `Unnamed volume` plus the volume ID when the name is null.
- `table-status` shows `Reviewed` or `Needs review` for each row, matching the server.
- `table-loading` marks the table `aria-busy="true"` with skeleton rows until data arrives.
- `table-empty` shows `No volumes to review` when the server has no volumes.
- `table-load-error` shows the `Volumes couldn't be loaded` alert. Retry sends a new request.
- `table-phone` at 390px: the page does not scroll sideways, and the table scrolls inside its card.

## How to get to it (user POV)

- Open `/`. The table is the only content on the page.
- Open `/?tier=<Tier>` for a filtered table (see `tier-filter.md`).

## Driving it with Playwright journeys

Preconditions:

- A fresh instance for the scenario under test, and `doctor.sh <port>` exits 0.

- **List and counts.** `$S/journeys.sh <normal-port> --grep "table lists"`. The journey reads `serverList`, opens `/`, and expects the counts text to equal `countsText(server.totals)`, `12 volumes` for the result count, 13 rows in `table "Storage volumes"` (header plus 12), all six column headers, and the right status text in each named row. Proof: `table-all.png`.
- **Unnamed volume.** In the same journey: the `View details for Unnamed volume vol-003` button is visible, and its row contains the text `vol-003`.
- **Phone layout.** In the same journey under `phone`: `expectNoPageHorizontalScroll`, and the table's scroll container has `scrollWidth > clientWidth`.
- **Loading.** `$S/journeys.sh <slow-port> --grep "skeletons"`. The table has `aria-busy="true"` right after navigation (`slow-loading.png`), then `false` within 10s with `12 volumes` (`slow-loaded.png`).
- **Empty.** `$S/journeys.sh <empty-port> --grep "no-volumes"`. The page shows `0 volumes · 0 need review` and `No volumes to review`, and has no table. Proof: `empty-state.png`.
- **Load error and retry.** `$S/journeys.sh <load-error-port> --grep "load failure"`. The alert `Volumes couldn't be loaded` shows the message `Volumes could not be loaded. Try again.` Clicking `Retry` sends at least one more `/api/volumes` request (counted from network responses), every response is a 500, and the alert stays. Proof: `load-error.png` and `load-error-after-retry.png`.

## Gotchas

- The table starts busy because the server renders skeletons and the client fetches the data. `openApp` waits for the counts. Use `page.goto` only when the loading state is what you want to see.
- The client retries a failed load once (`retry: 1`), so the error alert appears about a second after the first 500.
- The phone table has a minimum width of 896px. At 390px only the Volume and Region columns show without scrolling. This is by design, not a bug.
- The shell has a fixed height and the table body scrolls inside the card, so `fullPage` screenshots show only the first rows. Scroll the table container to capture more.
- In dev mode, a TanStack devtools badge floats over the bottom-right corner of every screenshot. It is not part of the production build.
- The global counts never change with the tier filter. They describe every volume.
