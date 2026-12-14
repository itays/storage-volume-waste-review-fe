# Changed evidence

When a reviewed volume's evidence differs from what the analyst saw at review time, the table marks the row with a second line, `Evidence changed`, under `Reviewed`. The drawer's Evidence section then shows the callout `Evidence changed since review`, which says the change does not change the savings tier. Each item is marked `Changed since review` (current detail, then `At review: <detail>`), `New since review`, or `No longer reported` (listed after the current items, with its detail at review). The tier badge, savings, review status, plan and global counts never change because of it. The server derives this as `evidenceChanges` on every API volume. The list is empty for unreviewed volumes and for volumes whose evidence still matches the review.

## Sub-features

- `evidence-changed-row` shows `Evidence changed` with an icon in the review status cell of reviewed volumes with changes, and nowhere else.
- `evidence-changed-callout` shows `Evidence changed since review` above the evidence list, only when there are changes.
- `evidence-changed-item` marks a changed item `Changed since review` and shows `At review: <detail>` under the current detail.
- `evidence-added-removed` marks new items `New since review` and lists removed items last as `No longer reported`. The fixture has no such case, so only the store tests (`src/server/volume-store.test.ts`) cover it.
- `evidence-tier-unchanged` keeps the tier badge, savings and `Reviewed` as they are.
- `evidence-fresh-review` reports no changes right after a review is saved, because the review snapshots the current evidence.

## How to get to it (user POV)

- Find the row marked `Evidence changed` (vol-006, the long `Finance Reconciliation Batch …` volume, under All or Significant) and open its drawer.

## Driving it with Playwright journeys

Preconditions:

- A fresh `normal` instance. vol-006 is the only volume with `evidenceChanges`: its `IOPS headroom` peak rose from 1,450 at review to 7,900.

- **Row marker and drawer.** `$S/journeys.sh <normal-port> --grep "changed evidence"`. The journey reads `serverList` and expects only vol-006 to carry changes. It expects exactly one table row with `Evidence changed`, that row to show `Reviewed`, and the drawer to show the callout, `Changed since review`, the current detail, `At review: …`, `Significant` and `Reviewed`. Under `phone`, the page does not scroll sideways. Proof: `table-evidence-changed.png`, `drawer-evidence-changed.png`.
- **API.** `curl -s "$url/api/volumes?tier=Significant"` shows `evidenceChanges` with one `changed` entry on vol-006 and `[]` on the rest.

## Gotchas

- Changes are derived on every read. Saving a review on any other volume never flags it, because the review stores the evidence shown at that moment.
- Items match by `title`. A renamed item counts as one removed and one new item.
- At 390px the review status column sits off screen inside the table's scroll area. Scroll the `Evidence changed` line into view before a screenshot.
