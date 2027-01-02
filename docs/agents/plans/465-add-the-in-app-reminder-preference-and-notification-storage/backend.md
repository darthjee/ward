# Backend Plan: Add the in-app reminder preference and notification storage

Main plan: [plan.md](plan.md)

## Overview

Add the storage for the in-app reminder channel in the lazy Bank module (a preference column and a new notification table) and expose the opt-in on the existing preference routes. No sweep delivery, no inbox routes, no frontend.

## Context

Spec: [in-app notification center delivery of bill reminders](docs/agents/specs/in-app-notification-center-delivery-of-bill-reminders/specs.md)
Spec revision: `sha256:2b0a0193836638c715ad4ffe1ab923bec70ede953bb099af3b85efca5fb70b2e`
The spec wins on technical detail; the issue on scope.

- The latest migration is `20261231120034-bank-create-transfer-schedules`.
- `ReminderPreferenceService` owns the defaults, the partial write and the `last_swept_at` reset. `UpdateReminderPreferenceDto` is read through `@StrictBody()`.
- `RemindersController` already has the personal-only guard, the `user-scoped` read and the `never` write. It needs no code change.
- Unit and e2e specs use in-memory repositories (`backend/tests/support/bank/`). MySQL specs are `*.integration-spec.ts` with an explicit migration and entity registry.

## Steps

- [01 — Migration, notification entity and registration](backend/01-notification-storage.md)
- [02 — In-app flag on the reminder preference](backend/02-preference-flag.md)
- [03 — MySQL integration coverage](backend/03-mysql-integration.md)

## CI Checks

| Command | CI job |
| --- | --- |
| `docker-compose run --rm ward_tests yarn coverage` | `backend_tests` |
| `docker-compose run --rm ward_tests yarn test:integration` | `backend_integration` |
| `docker-compose run --rm ward_tests yarn lint` | `backend_checks` |
| `docker-compose run --rm ward_tests yarn build` | `backend_build` |
| `docker-compose run --rm ward_tests yarn typecheck` | `backend_typecheck` |

Also check `migration:run` then `migration:revert` against the dev database (`docker-compose run --rm ward_app yarn migration:run`, after a build, since the CLI reads `dist/`).

## Notes

- **Amount column.** `model.md` says "Nullable decimal, sized like its source", but the source (`expected_amount` and the debt instalment) is `BIGINT` minor units, and the issue's decision says snapshot columns take the source's type. The spec wins: use `DECIMAL(18,4)`, nullable, mapped as `string | null`. It holds any amount up to 10^13 minor units in every currency exponent (0 to 4). MySQL returns four decimals (`"99.9000"`), so the later list issue must re-format by currency (the API example shows `"99.90"`).
- **"Marking read changes only `read_at`"** (`model.md` required tests) needs the mark-read route and the sweep, both out of scope here. This issue only creates the column; the test belongs to the inbox issue.
- Opting in to in-app delivers nothing until the sweep issue lands. Do not touch `ReminderSweepService` or the claim service.
- Permanent docs (`backend/routes/bank.md`, `modules/bank/bills.md`) are left to the spec's fold step.
- Keep `in-memory-bank-repos.ts` (286 lines) under the 300-line lint limit.
