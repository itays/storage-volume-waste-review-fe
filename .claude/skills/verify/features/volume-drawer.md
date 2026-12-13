# Volume drawer

Choosing a volume opens a modal drawer from the right (full width on a phone). It shows the tier badge, the name, the finding, nine facts (Region, Owner, Last attached, Volume ID, Volume type, Size, State, Monthly cost, Estimated savings), the evidence list, and the review section. Escape or `Close` dismisses the drawer and returns focus to the button that opened it.

## Sub-features

- `drawer-open-name` opens from the volume name button.
- `drawer-open-details` opens from the `View details for <name>` icon button.
- `drawer-facts` shows every fact, the finding, the tier, and one list item per evidence entry.
- `drawer-missing` shows `Unknown owner` for a null owner and `Not available` for a null last-attached date.
- `drawer-reviewed` shows `Reviewed` and the `Saved note` for an already-reviewed volume, with no form.
- `drawer-dismiss` closes on Escape or `Close` and restores focus to the opener.
- `drawer-phone` spans the full 390px viewport and does not make the page scroll sideways.

## How to get to it (user POV)

- Click a volume's name in the Volume column.
- Click the panel icon (`View details for <name>`) in the last column.
- Press Enter on either button with the keyboard.

## Driving it with Playwright journeys

Preconditions:

- A fresh `normal` instance, and `doctor.sh` exits 0.

- **Facts and evidence.** `$S/journeys.sh <port> --grep "facts and evidence"`. The journey clicks `button "legacy-app-root"` (vol-005) and expects `dialog "legacy-app-root"` to show the finding, the tier, all nine fact labels, `vol-005`, the `Evidence` heading, one `listitem` per evidence entry, `Needs review`, and the `Review note` field. Proof: `drawer-open.png`. Under `phone`, the dialog is at least 388px wide and the page does not scroll sideways. Escape hides the dialog, and focus returns to the name button.
- **Details button and Close.** `--grep "details button"`. The journey clicks `View details for Unnamed volume vol-003`, and `dialog "Unnamed volume"` shows `Not available`. Clicking `Close` hides it, and focus returns to the details button. Proof: `drawer-unnamed.png`.
- **Missing owner and already reviewed.** `--grep "missing owner"`. On `/?tier=Minor`, `dev-sandbox-02` shows `Unknown owner`. On `/?tier=Significant`, the long `Finance Reconciliation Batch …` volume shows `Reviewed` and `Saved note`, with no `Save review` button and no `Review note` field. Proof: `drawer-already-reviewed.png`.

## Gotchas

- The dialog's accessible name is the display name. Unnamed volumes are all named `Unnamed volume`, so scope by the opener, not by the dialog name, when more than one is in play.
- The drawer content is the selected volume from the current query. Changing the tier closes it on purpose.
- Closing the drawer discards an unsaved note. Reopening it shows an empty `Review note` field.
- A drawer for a volume reviewed in this session shows `Review saved.` only right after the save. After a reload, it shows `Reviewed` and the saved note.
