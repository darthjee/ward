**Spec hub:** [docs/agents/specs/provider-internal-scheduled-worker-for-the-reminder-sweep/specs.md](docs/agents/specs/provider-internal-scheduled-worker-for-the-reminder-sweep/specs.md)

## Context

Part of Epic #435: a Ward-managed, opt-in, in-process daily trigger for the existing bill-reminder sweep, Bank module only. This is the single implementation issue of the split in #454.

This issue implements the spec for #435. The spec hub is the path in this issue's `**Spec hub:**` pointer. The hub is the technical source of truth: where it and this issue disagree on technical detail, the hub wins.

**Implements:** [worker-contract.md](https://github.com/darthjee/ward/blob/main/docs/agents/specs/provider-internal-scheduled-worker-for-the-reminder-sweep/worker-contract.md), [configuration-and-lifecycle.md](https://github.com/darthjee/ward/blob/main/docs/agents/specs/provider-internal-scheduled-worker-for-the-reminder-sweep/configuration-and-lifecycle.md), [operations-and-testing.md](https://github.com/darthjee/ward/blob/main/docs/agents/specs/provider-internal-scheduled-worker-for-the-reminder-sweep/operations-and-testing.md)

## Problem

Bill reminders are sent only when a manually provisioned external scheduler calls the sweep route once a day. Ward cannot trigger delivery itself, even on infrastructure where the backend runs continuously.

## Benefits

Deployments with a continuously running backend can send reminders without provisioning an external daily scheduler, while every other deployment stays as it is.

## What to do

### Code (`backend`)

- Add the `WARD_REMINDER_SWEEP_WORKER_ENABLED` setting and its boot validation, including the `FRONTEND_BASE_URL` requirement (`configuration-and-lifecycle.md`, Configuration).
- Then add the in-process worker: one run per UTC day at 09:00 UTC with no catch-up and no retry, a single direct sweep call through the lazy loader, lazy Bank loading, shutdown, failure containment and logging (`worker-contract.md`; `configuration-and-lifecycle.md`).
- The scheduling library is left to this issue's plan; the spec fixes behaviour only.
- Correct the doc comment in `backend/src/bank/reminders/reminder-sweep.service.ts` that still points to the removed `docs/agents/specs/bill-reminders/delivery.md`.

### Documentation (`architect`)

Ships with the behaviour, never before it:

- `.env.dev.sample` (worker left disabled), `docs/agents/environment-variables.md`, `docs/agents/deployment.md` (support gate, preconditions, rollout, fallback, operational checks) and `docs/agents/modules/bank/bills.md`.
- Every statement that an unset secret turns reminders off, or that Ward runs no reminder timer, must say it holds only while the worker is disabled.
- Remove the worker from the bills list of deferred concerns.

The provenance footers and the spec removal belong to the fold issue #455.

### Review

- `security`: the change adds a trigger for email delivery and a logging surface.

## Fold-map coverage

Every non-`drop` Fold-map unit of the hub is assigned to this issue:

| Fold-map row | Destination |
| --- | --- |
| hub: Product decision | `modules/bank/bills.md` |
| `worker-contract.md`: Support gate | `deployment.md` |
| `worker-contract.md`: Schedule and missed runs, Invocation, Overlap and guarantees, Alternatives | `modules/bank/bills.md` |
| `configuration-and-lifecycle.md`: Configuration | `environment-variables.md` |
| `configuration-and-lifecycle.md`: Statements about an unset secret | `environment-variables.md`, `deployment.md`, `modules/bank/bills.md` |
| `configuration-and-lifecycle.md`: Startup and lazy loading, Shutdown, Run bounds, Failure containment and logging | `modules/bank/bills.md` |
| `operations-and-testing.md`: Preconditions, Rollout, Fallback and overlap, Operational checks | `deployment.md` |

The `drop` rows are not folded, but their rules, sequencing, exclusions and required tests still bind this issue.

## Constraints

- The worker is opt-in and disabled by default. Do not enable it on the current Render deployment or change hosting infrastructure. Merging while Ward is on Render is allowed; only enabling it waits for the preconditions.
- Preserve the existing Bank reminder sweep, lazy Bank loading, the protected `POST /bank/reminders/sweep.json` route, the database-backed delivery claims, the retry and lease rules, eligibility, limits and privacy constraints.
- No queue, distributed lock, leader election, event or listener, new module, table or route.

## Acceptance criteria

- The worker behaves as described in the three parts of the spec.
- The test matrix in `operations-and-testing.md` and each part's `Required tests` pass, including MySQL integration coverage for overlap.
- The existing reminder specs keep passing without changes to their expectations.
- Backend tests, lint, type check and build run through Docker Compose.
- The documentation listed above is updated in the same change.
- The `security` review has no open findings.

## Dependencies

- Blocked by #454.
- Blocks #455.

## Autonomous decisions

- **Scope boundaries:** as listed under What to do and Constraints, plus the Out of scope list of the spec hub; no frontend, proxy, Navi or infrastructure change (the declared spec adds no route or hosting change, and `.env` already reaches the backend through `env_file`).
- **Alternative solutions:** as decided in the Alternatives table of `worker-contract.md`; not reopened.
- **Scheduling library:** left to this issue's plan, as stated under What to do.
- **Edge cases:** those of the spec (early or late timer, restart across 09:00 UTC, suspended process, shutdown during a run, mail disabled, overlap, owners left over by the single call); no new ones added.
- **Backward compatibility:** disabled by default, so existing deployments are unchanged; the HTTP route, its secret rules and stored rows stay as they are.
- **Sequencing against #435:** implement and merge now, even though #435 says not to implement while on the current Render deployment (this issue and the spec hub both allow merging and defer only enabling).
- **Testing strategy:** the spec's test matrix and `Required tests`, run through Docker Compose, with overlap covered by the MySQL integration suite next to the existing reminder specs in `backend/tests/bank/reminders/`.
- **Performance and security:** the sweep's bounds are not widened and the new log lines follow `configuration-and-lifecycle.md`; `security` review as stated under Review.
- **Owning module:** `bank`, with no new module; the resident part of the worker sits with `BankRoutesModule` and reaches the sweep through the existing `ReminderSweepLoader` (existing lazy-module convention).
- **Data sensitivity and ownership:** no change to who is reminded or who sees data; no `data-access` review, since no endpoint, response field or visibility rule changes.
- **Memory footprint:** as in the spec; nothing Bank-related is loaded while disabled, and an enabled deployment needs memory for Bank after the first run.
- **Caching:** not applicable (no new route; the sweep route keeps its `never` class).
- **Deferred-worker sentence in deployment docs:** the "Bill reminder scheduler" section of `docs/agents/deployment.md` also says the provider-internal worker is deferred; replace that sentence in the same change, as is done for the bills list of deferred concerns.
- **Scheduled-transfer statements:** the "Ward runs no timer" statement in `docs/agents/modules/bank/transfer-schedules.md` stays unchanged (it refers only to the transfer sweep, which the worker does not cover).
- **New top-level folder:** not applicable (the change adds no root folder).

## Follow-ups

- Other `backend/src` comments (the delivery claim service, the reminder entities and the reminders migration) also point to the removed `docs/agents/specs/bill-reminders/` files; only the sweep service comment is part of this issue.
