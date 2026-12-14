# Volumes API

The server owns all reads, filtering, totals, validation, and writes. `GET /api/volumes?tier=…` returns `{ volumes, totals }`, where `totals` always counts every volume. `POST /api/volumes/:volumeId/review` with `{ "note": string }` records a one-time review. `PUT /api/volumes/:volumeId/plan` with `{ "action": "Keep" | "Resize" | "Migrate to gp3" | "Delete" | null }` sets or clears the planned action. Every error body has the shape `{ "error": { "code", "message" } }`.

## Sub-features

- `api-list` returns 200 with 12 volumes. A missing `tier` means `All`.
- `api-filter` returns tiers of 3, 4, 3, and 2 volumes, with `totals` the same as for `All`.
- `api-invalid-tier` returns `400 invalid_tier` for an unknown or wrongly cased tier.
- `api-review-ok` returns `200` with the updated volume and a trimmed note.
- `api-review-errors`: `400 invalid_json`, `422 invalid_note` (blank, not a string, over 500 characters), `404 volume_not_found`, and `409 already_reviewed` (including a repeat review).
- `api-plan`: `PUT …/plan` returns `200` with the updated volume and changes only `plannedAction`, whether or not the volume is reviewed. `null` clears it. Errors: `400 invalid_json`, `422 invalid_plan`, `404 volume_not_found`. There is no 409.
- `api-empty`: in the `empty` scenario, GET returns no volumes and zero totals, and POST returns 404.
- `api-load-error`: in the `load-error` scenario, GET returns `500 server_error` before it checks the tier.
- `api-save-error`: in the `save-error` scenario, POST review and PUT plan return `500 server_error`, each with its own message, and the store does not change.
- `api-slow`: in the `slow` scenario, both routes take at least 1.4 seconds.

## How to get to it (user POV)

- The UI calls `GET /api/volumes?tier=<Tier>` on every filter change and `POST …/review` on `Save review`.
- Call it directly with `curl` at `http://127.0.0.1:<port>`.

## Driving it with Playwright journeys

Preconditions:

- A fresh instance per scenario. vol-012 `jenkins-agent-root` is unreviewed. API journeys run under `laptop` only.

- **GET.** `$S/journeys.sh <normal-port> --grep "GET filters"`. The journey checks each tier's length, checks that `totals` matches All, and expects `?tier=major` to return 400 `invalid_tier`. Every response's status and body are attached to the report as JSON.
- **POST errors, then success.** `--grep "POST review"`. Against vol-012, it sends invalid JSON (a raw byte body), 400. It sends `{"note":"   "}`, `{"note":42}`, and a 501-character note, each 422 `invalid_note`. It sends to `vol-999`, 404, and reviews `vol-006` again, 409. It then sends `{"note":"  api journey  "}`, 200 with `reviewNote: "api journey"`. A repeat returns 409, and GET shows the first note.
- **Scenarios.** Run `$S/journeys.sh <port>` on the `empty`, `load-error`, `save-error`, and `slow` instances. Each runs its own `@<scenario>` API journey with the results above. The slow journey attaches `timings` (`getMs`, `postMs`).
- **curl equivalent.** Run `curl -s -w '\n%{http_code}\n' "$url/api/volumes?tier=Minor"`, then `curl -s -w '\n%{http_code}\n' -X POST "$url/api/volumes/vol-011/review" -H 'content-type: application/json' -d '{"note":"checked"}'`.

## Gotchas

- Playwright's `request.post` serializes `data` as JSON. Passing a string sends a JSON string, which returns 422, not 400. Send `Buffer.from("…")` for malformed JSON.
- A POST to an already-reviewed volume returns 409 even with an invalid note. The `already_reviewed` check runs before validation.
- In `load-error`, only GET fails. POST still writes to the store.
- Every POST in `normal` changes the instance for good. Do not review vol-001 or vol-002 from the API in an instance where UI journeys will run.
