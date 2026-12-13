# Savings tier filter

The `Savings tier` select narrows the table to one tier: Major, Significant, Moderate, or Minor. It also writes the choice to the URL as `?tier=<Tier>`, so a reload or a shared link keeps the filter. `All tiers` removes the param. The result count follows the filter, and the global counts stay the same.

## Sub-features

- `tier-select` filters rows to the chosen tier. Counts are Major 3, Significant 4, Moderate 3, and Minor 2.
- `tier-url` writes `?tier=<Tier>` to the URL. `All tiers` removes it.
- `tier-deeplink` opens `/?tier=Moderate` already filtered, with the select showing `Moderate`.
- `tier-unknown` treats an unknown `?tier=` value as All and removes it from the URL.
- `tier-global-counts` keeps the global counts the same under every filter.
- `tier-empty` shows `No <Tier> volumes` when a tier has no rows. The fixtures cannot reach this state (see Gotchas).

## How to get to it (user POV)

- Open the `Savings tier` select above the table and choose an option.
- Open a URL with `?tier=<Tier>`.
- Use the browser's Back and Forward buttons after you change the filter.

## Driving it with Playwright journeys

Preconditions:

- A fresh `normal` instance, and `doctor.sh` exits 0.

- **Each tier.** `$S/journeys.sh <port> --grep "each tier"`. For each tier, `chooseTier(page, tier)` clicks `combobox "Savings tier"` and then `option "<tier>"`. The journey expects the URL to match `tier=<tier>`, the result count to equal the tier size, the row count to equal the tier size plus one, a `View details for …` button for every volume that `serverList(request, tier)` returns, that many tier badges, and unchanged global counts. Proof: `tier-Major.png` through `tier-Minor.png`.
- **Back to all.** In the same journey: `chooseTier(page, "All tiers")` removes `tier=` from the URL and shows `12 volumes`.
- **Deep link and unknown tier.** `$S/journeys.sh <port> --grep "deep link"`. `/?tier=Moderate` shows `3 volumes`, and the combobox text is `Moderate`. `/?tier=Bogus` shows `12 volumes`, and the URL has no `tier=`.

## Gotchas

- Options are named `All tiers`, `Major`, and so on. `All` alone does not match an option.
- The API is case-sensitive (`?tier=major` returns 400), but the page treats any unknown value as All.
- Every tier has at least two fixture volumes, so `No <Tier> volumes` cannot be reached with the fixtures. A journey for it would need a different seed. Report the precondition as missing rather than mocking it.
- Changing the tier closes an open drawer. The repo's own e2e spec covers that, and also Back and Forward and switching during a slow load. These journeys do not repeat those checks yet.
