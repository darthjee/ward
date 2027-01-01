# Spec: define the recurring-transfer contract

## Context

Part of [Epic #228: Recurring / scheduled transfers](https://github.com/darthjee/ward/issues/228). Define and accept the complete technical/product contract before the implementation issues are created (by [#438](https://github.com/darthjee/ward/issues/438)). This is the specs-first split requested for the epic.

The pipeline spec will live at `docs/agents/specs/recurring-transfers/specs.md`, with concern-specific parts. Treat Epic #228 as source material, not as permission to leave its alternatives unresolved.

## What needs to be done

Create a pipeline spec for the recurring-transfer feature and add it to `docs/agents/specs.md`. Cover the schedule and occurrence model, recurrence, lifecycle, generated transfer behavior, API/UI contract, owner and role boundaries, protected sweep, retries/idempotency, caching, performance and testing. Include a complete Fold map and explicit Future epics for concerns deferred from MVP.

### Decisions to establish in the spec

Use Epic #228's chosen solution as the baseline and resolve every listed open choice. Unless repository conventions or a concrete compatibility constraint show otherwise, use the epic's recommended choice:

- Monthly/yearly only; recurring schedule belongs to exactly one personal or organization owner.
- Nominal date is the occurrence identity; monthly day clamps to month end, and yearly February 29 clamps to February 28 in non-leap years.
- Ledger pair date is the weekend-adjusted effective date; recurrence eligibility and idempotency remain keyed by nominal date.
- First occurrence is the first nominal date on or after `starts_on`; do not backfill before schedule creation/start or catch up missed historical periods automatically.
- Open-ended by default, with explicit end-date/stop semantics if accepted; lifecycle supports active, paused, stopped/archived and per-occurrence skip.
- Edits affect only not-yet-generated occurrences; generated pairs remain ordinary immutable-to-schedule historical transfers.
- A generated transfer pair is exactly the existing `bank_transfers` plus two linked transactions, using the existing writer, validation, pair locking, reconciliation and cache invalidation.
- Durable occurrence state with unique `(schedule_id, nominal_date)` protects concurrent/retried sweeps. Specify how a crash after pair creation but before state update is reconciled, and bound retries/leases.
- Sweep is externally invoked, protected and bounded; no correctness-critical in-process timer/listener.
- Preserve existing manual transfer and Bill Calendar behavior. Do not include settlement, provider-expense, cross-owner, cross-currency, bill payment, daily/weekly/custom cron or automatic account execution.
- Follow existing Bank ownership/role, uniform error, cache and no-cross-module-SQL rules.

The spec must make any necessary deviations explicit and justify them. Do not implement production code or migrations here.

### Suggested spec parts

- `model.md`: schedule/occurrence identity, fields, constraints and migration.
- `recurrence.md`: nominal/effective dates, clamp rules, start/end, due selection and missed sweeps.
- `lifecycle.md`: edit/pause/stop/skip/delete/archive/account changes and generated-pair behavior.
- `api-ui.md`: owner-scoped routes, validation/errors, schedule management and any approved preview/markers.
- `execution.md`: protected sweep, claim/lease/retry/crash recovery, batching and existing transfer-writer integration.
- `security-operations.md`: ownership, organization roles, secret, privacy, caching and deployment boundary.
- `testing.md`: required unit, MySQL concurrency, E2E and frontend coverage.

## Scope boundaries

**In scope:** decisions needed for the shared contract, migration shape, API/UI shape, recurrence and execution rules, ownership/security, cache/performance constraints, tests and fold destinations.

**Out of scope:** implementation, migrations, routes, scheduler configuration, UI code, bank settlement/payment-provider integration, provider-expense accounts, cross-owner/currency transfers, bill-linked payments, and creation of implementation issues (owned by [#438](https://github.com/darthjee/ward/issues/438)).

## Alternatives and issue decisions

Use the alternatives already recorded in Epic #228 as rejected unless the spec identifies a compelling project-specific reason to reopen one. In particular, do not replace durable occurrence state with request-time derivation, pre-create years of ledger pairs, use BillPayment rows, rely on lazy events or an in-process timer, or infer links from manual transactions.

The existing Bank transfer-pair and Bill recurrence documentation is authoritative for compatibility. The spec may propose shared pure recurrence code, but it must not change current Bill nominal/effective/payment behavior as a side effect.

## Sequencing

1. This issue writes the accepted spec and leaves the hub `Ready`. It creates no implementation issue.
2. [#438](https://github.com/darthjee/ward/issues/438) then splits the implementation from the `Ready` spec (expected: backend schedule/API, backend protected sweep, frontend, unless the spec shows a better split) and sets the hub to `Implementing`.
3. The fold issue [#428](https://github.com/darthjee/ward/issues/428) is last and runs only after implementation issues are complete and the spec is `Ready` or `Implementing`.

## Acceptance criteria

- [ ] A pipeline hub exists at `docs/agents/specs/recurring-transfers/specs.md` with `Origin: #228` and `Folded by: #428`.
- [ ] Hub and concern parts fully resolve the decisions above; every part has GitHub Reference and Required tests sections.
- [ ] The hub has a complete Fold map and any Future epics are explicit.
- [ ] `docs/agents/specs.md` lists the feature as `Ready` (or `Drafting` only while a separately-created enhancement issue remains open).
- [ ] No production code, migration or implementation issue is created before the contract is ready.
- [ ] The accepted spec lets [#438](https://github.com/darthjee/ward/issues/438) split the implementation without further product decisions.

## Responsible agent

**architect**, with **backend**, **frontend**, **data-access**, **security** and **infra** review.

## Solution

On top of the decisions above, the spec settles these points (reasons under Autonomous decisions):

- A schedule has an optional end date and is open-ended without one.
- Calendar preview of future occurrences is outside the MVP and is listed under Future epics. Generated pairs are marked in the UI.
- A late or failed daily sweep may still generate an occurrence whose effective date passed within a short bounded window that the spec fixes. Older occurrences are never generated, and resuming a paused schedule backfills nothing.
- The generated pair and the occurrence state are written in one database transaction, and the spec says how this closes the crash window.
- The sweep route follows the bill-reminder sweep convention (external caller, secret header, uniform `404`, counts-only response, `never` cached), with its own secret.
- An occurrence becomes due when its effective date is reached (UTC), so no future-dated pair is written.
- No occurrence with a nominal date before the schedule was created is generated, even inside the late-sweep window.
- A schedule produces at most one pair per period (month or year), also after its recurrence fields are edited. The spec says how this is enforced, since the `(schedule_id, nominal_date)` key alone does not do it.
- A generated pair that is later deleted (or unlinked) is never generated again.
- Generated pairs go through the shared transfer writer, so the spec states how they stay compatible with the movement classification of the [investment valuation history spec](https://github.com/darthjee/ward/blob/main/docs/agents/specs/investment-valuation-history/README.md).

## Autonomous decisions

- **Scope boundaries:** this issue delivers only the spec and its `docs/agents/specs.md` row; implementation issues are created by #438 (stated by #438 and the instruction for this run).
- **Hub path:** `docs/agents/specs/recurring-transfers/specs.md`, because the split tooling accepts only `specs.md` or `<topic>.md` hubs and #438 already points there (instruction for this run).
- **Alternative solutions:** the alternatives rejected in Epic #228 stay rejected (stated in the issue).
- **Hub status:** the spec PR leaves the hub and its index row as `Ready`, since no enhancement issue is planned (the `Ready` rule in `docs/agents/specs.md`).
- **End date:** an optional end date is accepted, otherwise the schedule is open-ended (Epic #228 lists optional end date/stop in scope and prefers it over count or balance endings).
- **Preview and markers:** generated-pair markers are in the MVP (Epic #228 scope); Calendar preview is deferred to Future epics (assumption: smallest scope).
- **Missed sweeps:** only a short bounded window of lateness is tolerated, with no older catch-up (assumption: a single failed daily run should not silently lose an occurrence, while historical periods are still never backfilled).
- **Crash recovery:** pair and occurrence state commit together (existing one-transaction pair writer in `modules/bank/transfers/operations.md`).
- **Sweep protection:** same convention as the bill-reminder sweep in `backend/routes/bank.md`, with a separate secret (assumption: limits what one leaked secret can trigger).
- **Backward compatibility:** manual transfer, link/unlink and Bill Calendar behavior stay unchanged, and schedule data is additive (stated in the issue and Epic #228).
- **Edge cases:** the spec covers the edge-case list of Epic #228, including account archive, delete and owner changes (parent issue).
- **Testing strategy:** `testing.md` covers the matrix in Epic #228, plus the late-sweep window (parent issue).
- **Owning module:** the existing lazy `bank` module, with no new module and no cross-module SQL (stated in the issue).
- **Data sensitivity and ownership:** personal or organization financial data under the existing ownership, role and uniform-error rules (stated in the issue).
- **Performance, security and memory:** the sweep is paged and bounded, with no in-process timer or new queue dependency (Epic #228).
- **Caching:** schedule reads are `user-scoped`, writes and the sweep are `never`, and Navi warms nothing (Epic #228).
- **Due moment:** an occurrence is due once its effective date is reached in UTC (the transfer writer rejects dates beyond UTC today + 1 day, per `modules/bank/transfers/operations.md`).
- **Start before creation:** nominal dates before the schedule's creation are never generated (Epic #228 forbids retroactive generation before `starts_on` or creation).
- **One pair per period:** recurrence edits cannot produce a second pair in an already generated period (Epic #228 chooses one occurrence pair per period).
- **Removed pairs:** deleting or unlinking a generated pair never causes regeneration (Epic #228 edge cases; unlink treated like delete is an assumption: easiest to revert).
- **Investment accounts:** generated pairs follow whatever classification the shared transfer writer applies (existing convention: one writer for all transfers).

## Follow-ups

- [#428](https://github.com/darthjee/ward/issues/428) still names the hub `docs/agents/specs/recurring-transfers/README.md` (including in its provenance footer); it should name `specs.md`.
- `docs/agents/specs.md` asks for one `README.md` per feature, which differs from the hub name the split tooling accepts; the convention may need to allow `specs.md`.
