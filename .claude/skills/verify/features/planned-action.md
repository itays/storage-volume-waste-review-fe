# Planned action

In the drawer of any volume, reviewed or not, the analyst records a planned action: `Keep`, `Resize`, `Migrate to gp3`, or `Delete`. A plan is intent only. It never marks the volume reviewed, never changes its tier, and changes nothing in AWS. The drawer shows `Plan: <action>` or `No plan recorded`, and the table shows the same text as a muted second line under the review status. Saving `Delete` asks for confirmation first. `Clear plan` removes a recorded plan.

## Sub-features

- `plan-status` shows `Plan: <action>` or `No plan recorded` in the drawer and in the row.
- `plan-choose` prompts `Choose a planned action.` when `Save plan` is pressed with nothing selected, and sends nothing.
- `plan-save` stores the action and shows `Plan saved. Nothing changed in AWS.` The review flag, note, tier and totals stay the same.
- `plan-delete-confirm` opens the alert dialog `Record Delete as the plan?`. Escape or `Cancel` closes only the dialog, keeps `Delete` selected, and returns focus to `Save plan`. `Record Delete plan` saves.
- `plan-clear` sends `null`, shows `Plan cleared.`, and the status returns to `No plan recorded`.
- `plan-reviewed` lets a reviewed volume's plan change without touching its review.
- `plan-persist` keeps the plan after a reload.
- `plan-error` shows the alert `Plan not saved` with the server message, keeps the selection, and changes nothing on the server.

## How to get to it (user POV)

- Open any volume's drawer (see `volume-drawer.md`), scroll to `Planned action`, choose an action, and press `Save plan`.

## Driving it with Playwright journeys

Preconditions:

- A fresh instance. `PLAN_TARGET[project]` must have no plan and no review: vol-008 `logs-archive` for laptop, vol-010 `staging-redis` for phone. vol-006 arrives with `Plan: Resize`.

- **Record, change, Delete, clear.** `$S/journeys.sh <normal-port> --grep "plan"`. The journey checks the seeded row, opens the target, presses `Save plan` with nothing chosen, then saves `Keep`, `Resize` and `Migrate to gp3` in turn, comparing `serverList` after each. It opens the Delete dialog and dismisses it with Escape and with `Cancel`, then confirms. It reloads, clears the plan, records `Keep`, saves a review, and changes the plan to `Resize` on the now-reviewed volume. Proof: `table-before.png`, `drawer-no-plan.png`, `plan-saved-<action>.png`, `delete-confirm.png`, `delete-cancelled.png`, `table-after-delete-plan.png`, `plan-after-reload.png`, `plan-cleared.png`, `reviewed-volume-plan-changed.png`.
- **Save failure.** `$S/journeys.sh <save-error-port> --grep "plan"`. Saving `Resize`, then confirming `Delete`, both show `Plan not saved` with `The plan could not be saved. Try again.`, keep the selection, and leave `serverList` unchanged. Proof: `plan-save-error.png`, `plan-delete-save-error.png`.
- **API.** `curl -s -X PUT "$url/api/volumes/vol-004/plan" -H 'content-type: application/json' -d '{"action":"Delete"}'`. See `volumes-api.md` for status codes.

## Gotchas

- Radios are named by their title only (`radio "Migrate to gp3"`), with the description attached through `aria-describedby`.
- The alert dialog animates in. Wait for `document.getAnimations()` to finish before a screenshot, or the dialog is captured half transparent.
- At 390px the review status column sits off screen inside the table's scroll area. Scroll the plan line into view before a screenshot.
- `save-error` fails plan saves and review saves alike, each with its own message.
