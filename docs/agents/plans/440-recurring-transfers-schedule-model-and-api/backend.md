# Backend Plan: Recurring transfers: schedule model and API

Main plan: [plan.md](plan.md)

## Context

Spec: [recurring transfers](docs/agents/specs/recurring-transfers/specs.md)
Spec revision: `sha256:5a6b3109e00046f197825b36f85dbd4cdfe55acf8ad537bccce240b46d5ee319`
The spec wins on technical detail; the issue on scope.

## Overview

Backend only, in `backend/src/bank/` (new code under `transfer-schedules/`). The entities and a
thin `TransferSchedulesController` are resident in `BankRoutesModule`; all logic is lazy in
`BankModule`. Each step is one commit with its own specs, and leaves the suites green.

## Steps

1. [Model and migration](backend/01-model-and-migration.md)
2. [Recurrence rules](backend/02-recurrence-rules.md)
3. [Account eligibility](backend/03-account-eligibility.md)
4. [Create and read API](backend/04-create-and-read-api.md)
5. [Edit, states and delete](backend/05-edit-states-and-delete.md)
6. [Occurrences, skip and unskip](backend/06-occurrences-skip-unskip.md)
7. [Transaction marker](backend/07-transaction-marker.md)

## CI Checks

From `.circleci/config.yml`:

| CI job | Command |
| --- | --- |
| `backend_tests` | `docker-compose run --rm ward_tests yarn coverage` |
| `backend_integration` | `docker-compose run --rm ward_tests yarn test:integration` |
| `backend_checks` | `docker-compose run --rm ward_tests yarn lint` |
| `backend_build` | `docker-compose run --rm ward_tests yarn build` |
| `backend_typecheck` | `docker-compose run --rm ward_tests yarn typecheck` |

Also verify the migration against the dev database with
`docker-compose run --rm ward_app yarn migration:run` and then `yarn migration:revert`
(use `exec` while `make dev-up` is running).

## Notes

- **Out of scope:** sweep route, sweep secret, `TransferWriter` split, the
  `InvalidatesPaths` interceptor change, any frontend, permanent docs (#428).
- **Locks and isolation:** a locking read that joins the source account would lock the account
  before or with the schedule. Lock the schedule row by id alone `FOR UPDATE`, then the accounts
  (`lockTransferAccounts`), and re-check the owner under the locks. Under `REPEATABLE READ`, do
  not make a plain read in the transaction before the schedule lock, or later reads are stale.
- **Check order (`404` then `400`):** `@StrictBody()` validates before the handler, so a
  malformed body answers `400` even for a foreign schedule id. This is the existing convention
  of the bank routes and reveals nothing. The plan keeps it; body checks that depend on the
  record (`due_month` on `monthly`, merged `ends_on`, amount decimals) run after the `404`.
- **Failed rows:** as the issue decides, a `failed` row with fewer than 3 attempts does not hold
  its period inside the late window. Tests seed such rows directly.
- **Account delete deadlock:** the cascade locks account then schedule, the reverse of schedule
  writes. Map the deadlock to `409 CONCURRENT_UPDATE` in `AccountService.delete` (step 5).
- **Migration order:** take `20261231120034`, or the next free timestamp if another branch
  landed one first.
- Keep files under 300 lines: one service per concern (create and read, edit and states,
  occurrences).
- No new dependency, env var, proxy rule or Navi entry.
