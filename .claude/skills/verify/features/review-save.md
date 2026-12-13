# Review save

In the drawer of an unreviewed volume, the analyst types a review note (1 to 500 characters after trimming) and chooses `Save review`. On success, the drawer shows `Reviewed`, the confirmation `Review saved. The savings tier and evidence are unchanged.`, and the saved note. The row and the global counts update. A review is one-time and survives a reload, but not a server restart. A failed save keeps the note so the analyst can retry.

## Sub-features

- `save-validate` rejects an empty or blank note with `Enter a review note.` and marks the field `aria-invalid="true"`.
- `save-counter` shows `N / 500 characters` while the analyst types.
- `save-success` stores the trimmed note, shows the confirmation, and replaces the form with the saved note.
- `save-side-effects`: the server marks the volume reviewed with the trimmed note, `needingReview` drops by one, and the tier and evidence stay the same.
- `save-row` shows `Reviewed` in the row after the drawer closes, and focus returns to the opener.
- `save-persist` keeps the review after a reload, with no form in the drawer.
- `save-error` shows the alert `Review not saved` with the server message, keeps the note, and changes nothing on the server.
- `save-pending` disables the button and labels it `Saving review…` while the request runs.

## How to get to it (user POV)

- Open any unreviewed volume's drawer (see `volume-drawer.md`), type in `Review note`, and choose `Save review`.
- Press Enter on the focused `Save review` button.

## Driving it with Playwright journeys

Preconditions:

- A fresh instance. `REVIEW_TARGET[project]` must be unreviewed: vol-001 `analytics-scratch-01` for laptop, and vol-002 `ml-training-cache` for phone. The journey asserts this first.

- **Validation.** `$S/journeys.sh <normal-port> --grep "save a review"`. On `/`, the journey picks the `Major` tier, opens the target, and clicks `Save review` with an empty note. It expects `Enter a review note.`, `aria-invalid="true"`, and server totals unchanged. Proof: `review-empty-note-error.png`.
- **Save.** It fills `   Verified idle via <project> journey   ` and expects `<len> / 500 characters`. It clicks `Save review` and expects `Review saved.`, the trimmed note, no `Review note` field, and the tier badge still present. Proof: `review-saved.png`.
- **Side effects.** `serverList` shows the target equal to its earlier value plus `reviewed: true` and `reviewNote: <trimmed>`, and `needingReview` is one lower. The page's global counts match.
- **Row and focus.** Escape closes the drawer. Focus returns to the name button, and the row shows `Reviewed`.
- **Persistence.** After a reload, `?tier=Major` is still in the URL and the row still shows `Reviewed`. Reopening the drawer shows the note and no `Save review` button. Proof: `review-after-reload.png`.
- **Save failure.** `$S/journeys.sh <save-error-port>`. The journey fills `This save should fail` and saves. It expects the alert `Review not saved` with `The review could not be saved. Try again.`, the note still in the field, `Needs review`, an enabled `Save review`, and `serverList` equal to its value before the save. Proof: `save-error.png`.
- **Pending.** `$S/journeys.sh <slow-port> --grep "slow save"`. Right after the click, `button "Saving review…"` is disabled (`slow-saving.png`). `Review saved.` follows within 10s (`slow-saved.png`).

## Gotchas

- A second review of the same volume returns `409 already_reviewed`, and the drawer then refetches. Always review a volume that no other journey in the same instance has reviewed. On a reused instance the precondition assertion fails, so launch a fresh instance.
- The server runs the validation. The empty-note error comes back from a real POST that returns 422. It is not a client-side check.
- The `Review saved.` text exists only until the drawer remounts. After a reload, assert the saved note instead.
- The repo e2e spec mocks a 500 with `page.route`. Verify journeys use `DEMO_SCENARIO=save-error` instead, so the failure goes through the real server.
