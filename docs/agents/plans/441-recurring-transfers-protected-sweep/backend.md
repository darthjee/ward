# Backend Plan: Recurring transfers: protected sweep

Main plan: [plan.md](plan.md)

## Overview

Add `POST /bank/transfer-schedules/sweep.json`: a resident thin controller and secret guard, with the
sweep logic in the lazy `BankModule`, writing pairs through the existing `TransferWriter`. No
migration, entity, dependency or new module: #440 already provides the tables, `dueOccurrence`,
`blockedReason` and the schedule locks.

## Context

Spec: [recurring transfers](docs/agents/specs/recurring-transfers/specs.md)
Spec revision: `sha256:5a6b3109e00046f197825b36f85dbd4cdfe55acf8ad537bccce240b46d5ee319`
The spec wins on technical detail; the issue on scope.

Existing code the steps build on, all under `backend/src/`:

- Reminder sweep pattern: `bank/reminders/reminder-sweep.{controller,guard,service}.ts`,
  `bank/reminders/reminder.config.ts`, `bank/bank-config.module.ts`.
- `bank/transfer-schedules/{schedule-recurrence,schedule-account-eligibility}.ts`.
- `bank/transfers/{transfer.writer,transfer-locks}.ts`.
- `core/cache/cache-invalidation.{decorator,interceptor}.ts`.

## Steps

1. [Post-handler invalidation](backend/01-post-handler-invalidation.md)
2. [Transfer writer split](backend/02-transfer-writer-split.md)
3. [Sweep secret, config and guard](backend/03-sweep-secret.md)
4. [One occurrence per schedule](backend/04-occurrence-generation.md)
5. [Batch and route](backend/05-sweep-route.md)
6. [MySQL and end-to-end tests](backend/06-tests.md)

Steps 1 to 3 are independent; 4 needs 2; 5 needs 1, 3 and 4; 6 needs 5.

## CI Checks

Jobs of `.circleci/config.yml` for `backend/`:

| Job | Local command |
| --- | --- |
| `backend_tests` | `docker-compose run --rm ward_tests yarn coverage` |
| `backend_integration` | `docker-compose run --rm ward_tests yarn test:integration` |
| `backend_checks` | `docker-compose run --rm ward_tests yarn lint` |
| `backend_build` | `docker-compose run --rm ward_tests yarn build` |
| `backend_typecheck` | `docker-compose run --rm ward_tests yarn typecheck` |

## Notes

- Left to the architect, not in these steps: `docs/agents/architecture/caching.md` (record the
  post-handler declaration of step 1 and the sweep's paths) and `.env.dev.sample` (empty
  `WARD_TRANSFER_SWEEP_SECRET`). `deployment.md` and `environment-variables.md` wait for the spec
  fold.
- The endpoint needs a security review before merge.
- Two overlapping sweeps: the second can take the schedule lock between the first's rollback and
  its failure record, so both fail on the same day. Step 4 does not increment `attempt_count`
  twice for one `failed_on` date, which keeps "one attempt a day".
- An error raised before the due occurrence is known has no period to record: log it and leave the
  schedule unmarked.
- Marking a schedule also moves its `updated_at` (column `ON UPDATE`); accepted unless a response
  test shows it matters.
- If the request fails after pairs were committed (for example the `has_more` count), no
  invalidation header is sent; reads stay stale until the owner's next write, as the spec accepts
  for a lost response.
