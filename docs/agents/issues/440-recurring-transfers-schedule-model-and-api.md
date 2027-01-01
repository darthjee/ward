**Spec hub:** [docs/agents/specs/recurring-transfers/specs.md](docs/agents/specs/recurring-transfers/specs.md)

## Context

Part of Epic #228: a saved transfer schedule between two accounts of one owner that periodically creates an ordinary linked transfer pair. Bank module only. This is the first of three implementation issues: it delivers the data model and the owner-scoped API that the sweep and the frontend build on. It generates no pair by itself.

This issue implements part of the spec for #438. The spec hub is the path in this issue's `**Spec hub:**` pointer. The hub is the technical source of truth: where it and this issue disagree on technical detail, the hub wins.

**Implements:** [model.md](https://github.com/darthjee/ward/blob/main/docs/agents/specs/recurring-transfers/model.md), [recurrence.md](https://github.com/darthjee/ward/blob/main/docs/agents/specs/recurring-transfers/recurrence.md), [lifecycle.md](https://github.com/darthjee/ward/blob/main/docs/agents/specs/recurring-transfers/lifecycle.md), [api-ui.md](https://github.com/darthjee/ward/blob/main/docs/agents/specs/recurring-transfers/api-ui.md), [security-operations.md](https://github.com/darthjee/ward/blob/main/docs/agents/specs/recurring-transfers/security-operations.md), [testing.md](https://github.com/darthjee/ward/blob/main/docs/agents/specs/recurring-transfers/testing.md)

## Problem

A user who moves the same amount between two of their accounts every month or year has to record each transfer by hand. Ward has no model or API to save that schedule.

## Benefits

- Owners can save and manage transfer schedules through the API, in personal and organization contexts.
- The sweep and the frontend issues of this split get the model, the rules and the shared account eligibility code they build on.

## What to do

- Add the `bank_transfer_schedules` and `bank_transfer_occurrences` tables, entities and the `bank-create-transfer-schedules` migration.
- Implement the recurrence rules (dates, eligibility, late window, one pair per period, `next_occurrence`), reusing the bill occurrence helpers without changing bill behaviour.
- Implement the lifecycle: states, edits, skip and unskip, delete, and account deletion.
- Write the account eligibility rules once, as shared code: they give `blocked_reason` here and the sweep reuses them for its `suppressed` reasons.
- Add the `TransferSchedulesController` routes with request validation, error order, the 100-schedule limit, responses and pagination.
- Add `schedule_id` to the `transfer` field of transactions, with no extra query per row.
- Apply ownership, roles, privacy and cache classes (reads `user-scoped`, writes `never`, no `public` route, no Navi entry).
- Not in this issue: the sweep route, the transfer writer split, the sweep secret, and any frontend.

- Carry the `**Implements:**` links above to the hub sections this issue implements.

## Acceptance criteria

- The routes behave as in `api-ui.md`, in both personal and organization contexts.
- The model, migration, recurrence, lifecycle, API and ownership tests of `testing.md` pass. Cases that need a generated pair or occurrence may seed the rows directly.
- Manual transfers, link / unlink and bill recurrence behave as before.

## Dependencies

- None. It blocks the sweep and the frontend issues of this split.

## Autonomous decisions

- **Scope boundaries:** as listed under What to do. From `security-operations.md`, this issue takes ownership, roles, privacy, caching of the schedule and occurrence routes, and the performance rules for its own code; the secret, `.env.dev.sample`, the `InvalidatesPaths` interceptor change and the scheduler deployment belong to the sweep issue (#441). Permanent docs are folded by #428.
- **Alternative solutions:** not applicable (the design is fixed by the spec hub).
- **Edge cases:** those of `recurrence.md`, `lifecycle.md` and `api-ui.md`. Schedule writes (PATCH, lifecycle, skip, unskip, delete) lock the schedule row first and then the accounts, as `execution.md` (Generating one occurrence) requires, so the sweep can rely on it; a deadlock or lock timeout is `409 CONCURRENT_UPDATE`.
- **Next occurrence and failed rows:** a `failed` row with fewer than 3 attempts does not hold its period for `next_occurrence` while its date is inside the late window (assumption: smallest reading of "a `failed` row that may be retried" in `recurrence.md` and `execution.md`). Tests seed such rows directly.
- **Backward compatibility:** the migration is additive and sorted after `20261231120033-bank-create-reminders`; `transfer.schedule_id` is an additive response field; manual transfers, link / unlink and bill recurrence keep their behaviour.
- **Investment classification:** not a dependency; scheduled pairs get whatever the shared transfer writer assigns, per `lifecycle.md` (Generated pairs).
- **Testing strategy:** the Model and migration, Recurrence, Lifecycle and generated pairs, and API parts of `testing.md`, plus the ownership cases of its API part; cases that need the sweep itself (concurrent sweeps, `suppressed` rows written by it) belong to #441. Suites, lint, typecheck and build run through `docker-compose`.
- **Performance and security:** lists page at 50 with account and period data read in batched queries; request bodies are never logged; foreign and unknown records answer uniformly, as `security-operations.md` and `api-ui.md` state.
- **Owning module:** the existing lazy `bank` module; only the entities and the thin controller are resident. No other module's data is touched.
- **Data sensitivity and ownership:** financial data owned through the source account, with the role matrix of `api-ui.md`; no owner columns.
- **Memory footprint:** within the 512 MB limit (no new dependency, timer or worker).
- **Caching:** schedule and occurrence `GET`s are `user-scoped`, writes are `never` and invalidate the owner prefix; no `public` route and no Navi entry.
