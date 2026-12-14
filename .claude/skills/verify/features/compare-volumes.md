# Compare volumes

The first table column holds a checkbox per row, named `Select <name> to compare` (`Select Unnamed volume vol-003 to compare` for an unnamed volume). There is no select-all control. Picking a volume shows a compare bar at the bottom of the table card, which reads `1 of 2 selected` and then `2 selected` in a live region. Once two are picked, every other checkbox is disabled and the bar says why. `Compare` stays disabled until two are picked, and `Clear` empties the selection. `Compare` opens a read-only sheet, `Compare volumes`, that holds a table, `Volume comparison`. The header shows both names and IDs. Twelve rows follow in this order: Savings tier, Estimated monthly savings, Monthly cost, Finding, Volume type, Size, State, Last attached (UTC), Region, Owner, Review, and Evidence. Each volume keeps its own tier, savings and evidence list. Nothing is summed, scored or aligned across the two volumes. The selection lives in page memory only. It survives closing the sheet and clears when the tier filter changes.

## Sub-features

- `compare-select` checks up to two volumes, in pick order, and disables the rest at two.
- `compare-bar` shows `1 of 2 selected` with `Select one more volume to compare.`, or `2 selected` with `Only two volumes can be compared. Uncheck one to choose another.`, plus `Clear` and `Compare`.
- `compare-sheet` opens the sheet from the right. It is full width at 390px and about 768px wide at 1440px.
- `compare-rows` shows the twelve rows. Null values use the drawer's fallbacks (`Unnamed volume`, `Unknown owner`, `Not available`). The Review row shows the review status, `Evidence changed` when it applies, the plan, and the saved note. The Evidence row shows each volume's own list, with the drawer's change markers.
- `compare-layout` puts label, A and B in one line at 1440px. At 390px the label spans both columns above the two values, and the header with both names stays pinned while the rows scroll.
- `compare-dismiss` closes on Escape or `Close`, returns focus to `Compare`, and keeps both boxes checked.
- `compare-clear-on-filter` clears the selection when the tier filter changes, like the drawer.

## How to get to it (user POV)

- Under any tier, check two rows' `Select … to compare` boxes, then choose `Compare` in the bar under the table.

## Driving it with Playwright journeys

Preconditions:

- A `normal` instance. The journey compares vol-006 (long name, reviewed, `Evidence changed`, `Plan: Resize`, a saved note) with vol-003 (unnamed, `lastAttached` null). It reads both from `serverList`, so plans or reviews saved by other journeys in the same instance do not break it.

- **Select, compare, dismiss, filter.** `$S/journeys.sh <normal-port> --grep "compare"`. The journey checks the bar text, that a third checkbox is disabled, the header names and IDs, the twelve row labels in order, the tier and savings cells against the server, `Not available` for vol-003, `Evidence changed` only for vol-006, and each volume's evidence titles. It then checks that the sheet does not scroll sideways, that Escape returns focus to `Compare` with both boxes still checked, and that choosing a tier clears them. Under `phone` it also checks that the page does not scroll sideways and that the header stays pinned after scrolling to the bottom. Proof: `compare-bar.png`, `compare-sheet.png`, and on phone `compare-sheet-scrolled.png`.

## Gotchas

- Snap only after `settleAnimations(page)`. The sheet slides in, and the `Compare` button fades from its disabled opacity.
- At 390px the checkbox column is the first column, so it stays in view while the rest of the table scrolls sideways inside its card.
- The header sits at `top: -1px`. At Pixel 7's 2.625 device pixel ratio, a `top: 0` header let a sliver of row text show above it at the bottom of the scroll.
- The comparison never fetches. It reads both volumes from the list already loaded for the current tier.
