# Spec: recurring transfers

- **Status:** Ready
- **Origin:** #228
- **Folded by:** #428

A saved transfer schedule between two accounts of one owner that periodically creates an ordinary
linked transfer pair. Bank module only.

## Purpose

This spec is the one contract the backend and frontend implementation issues of Epic #228 build
against. It is written before those issues are created.

## Product decision

- A **schedule** moves a fixed positive amount from a source account to a destination account of
  the same owner, `monthly` or `yearly`, open-ended unless it has an end date.
- When an occurrence is due, Ward records one ordinary linked transfer: one `bank_transfers` row
  and two transactions, written by the same writer as a manual transfer. Ward never moves money
  at a bank and marks no settlement status.
- The **nominal date** identifies an occurrence. The pair is dated on the **effective date** (a
  weekend moves to the next Monday).
- Nothing is backfilled. Only a run late by at most 3 days still generates an occurrence.
- An external scheduler calls a protected, bounded sweep. Ward runs no timer, cron, queue or
  listener for it.
- Manual transfers, link / unlink and the Bill Calendar behave as before.

## Scope

In scope: the schedule and occurrence data model, migration, recurrence, lifecycle, routes, UI,
the protected sweep, retries and idempotency, ownership and roles, caching, performance and tests.

Out of scope: bank settlement or payment providers, provider-expense or credit-card accounts,
cross-owner and cross-currency schedules, paying bills, daily, weekly or custom cron schedules,
instalment counts and balance-based stops, notifications, automatic catch-up of missed periods,
and heuristic linking of manual transactions.

## Deviations from the epic

| Epic #228 recommendation | Decision here | Why |
| --- | --- | --- |
| The occurrence row is claimed before the pair is created, with a lease on `generating` rows | No `generating` state and no lease: the schedule row lock is the claim, and pair and occurrence commit in one transaction | There is no window to lease: a crash rolls both back and releases the lock |
| Unique `(schedule_id, nominal_date)` only | That key plus a unique `(schedule_id, period_key)` | An edit of the due day or month must not give a period a second pair |
| Schedule edits change the recurrence fields | `frequency` is fixed at creation | Monthly and yearly periods are not comparable, so a change could repeat a period |
| No retroactive pairs after a pause or archive | Also: an account that is archived or unusable when the sweep runs consumes that occurrence (`suppressed`) | Unarchiving must not write a late pair |

## Parts

- [model.md](model.md): tables, fields, constraints and migration (backend).
- [recurrence.md](recurrence.md): dates, eligibility, late window and one pair per period
  (backend).
- [lifecycle.md](lifecycle.md): states, edits, skip, delete, account changes and generated pairs
  (backend, frontend).
- [api-ui.md](api-ui.md): routes, validation, errors, responses and screens (backend, frontend).
- [execution.md](execution.md): the sweep, transactions, retries, batching and the transfer
  writer (backend).
- [security-operations.md](security-operations.md): ownership, roles, secret, privacy, caching
  and deployment (backend, frontend).
- [testing.md](testing.md): test matrix (backend, frontend).

The schedule model and API come first. The sweep and the frontend build on them.

## Fold map

| Part / section | Destination |
| --- | --- |
| hub: Purpose, Scope, Deviations from the epic | `drop` (delivery notes; the reasons fold with each rule) |
| hub: Product decision | `docs/agents/modules/bank/transfer-schedules.md` |
| hub: Future epics | `drop` (created as epics at fold time) |
| hub: Reference, Required tests | `drop` (delivery notes) |
| `model.md` | `docs/agents/modules/bank/transfer-schedules.md` and `docs/agents/modules/bank.md` (entities and index) |
| `recurrence.md` | `docs/agents/modules/bank/transfer-schedules.md` |
| `lifecycle.md` | `docs/agents/modules/bank/transfer-schedules.md` and `docs/agents/modules/bank/transfers.md` (replaces the Deferred entry) |
| `api-ui.md` | `docs/agents/backend/routes/bank/transfer-schedules.md` and `docs/agents/backend/routes/bank/transfers.md` (`schedule_id`) and `docs/agents/backend/routes/bank.md` (controllers, roles, parts) and `docs/agents/modules/bank/ui.md` (screens and menu) |
| `execution.md` | `docs/agents/modules/bank/transfer-schedules.md` and `docs/agents/backend/routes/bank/transfer-schedules.md` (sweep route) |
| `security-operations.md` | `docs/agents/deployment.md` and `docs/agents/environment-variables.md` and `docs/agents/architecture/caching.md` and `docs/agents/modules/bank/transfer-schedules.md` |
| `testing.md` | `drop` (delivery notes) |

## Future epics

### Calendar preview of scheduled transfers

Show upcoming scheduled transfers before they are generated, in the Calendar or on the schedule
page. It must derive dates from the rules of [recurrence.md](recurrence.md), write no ledger row,
keep transfers out of Calendar bill totals and reminders, and keep the existing Calendar range and
occurrence caps for bills unchanged. From [api-ui.md](api-ui.md#screens).

## Reference

- [Issue #427](https://github.com/darthjee/ward/issues/427)
- [Epic #228](https://github.com/darthjee/ward/issues/228)
- [Split issue #438](https://github.com/darthjee/ward/issues/438)
- [Fold issue #428](https://github.com/darthjee/ward/issues/428)
- [Bank: transfers](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/transfers.md)

## Required tests

See [testing.md](testing.md).
