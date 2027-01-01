## Context

Issue [#435](https://github.com/darthjee/ward/issues/435) replaces the manually provisioned daily trigger for bill-reminder delivery with an opt-in Ward-managed worker, but only when deployment provides a continuously available backend process or permanent scheduler. The current sleep-capable Render deployment remains on the external scheduler. Preserve the existing reminder sweep, its database-backed claims and bounded behavior, the Bank module's lazy loading, and the protected manual HTTP trigger.

Treat #435 as the source for agreed product scope and operational constraints. Preserve the existing contracts in [Bank → Bills → Reminders](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/bills.md#reminders), [Deployment → Bill reminder scheduler](https://github.com/darthjee/ward/blob/main/docs/agents/deployment.md#bill-reminder-scheduler), and [Environment Variables](https://github.com/darthjee/ward/blob/main/docs/agents/environment-variables.md). This issue creates the decision-complete pipeline spec before the implementation split; it documents contracts and observable behavior, not implementation steps.

## Deliverable: generate the spec hub

This issue **generates** the spec hub, which does not exist yet: create `docs/agents/specs/provider-internal-scheduled-worker-for-the-reminder-sweep/specs.md` together with its parts. Its absence is expected and is not a blocker. This issue deliberately carries no spec pointer line, because it produces the spec instead of consuming one.

## Goal

Create an indexed spec that lets implementation issues use one source of truth for the worker's opt-in configuration, supported deployment conditions, schedule/lifecycle semantics, invocation contract, operational behavior, and tests. The spec must not reopen decisions already settled in #435.

## Decisions to carry into the spec

- Use an explicitly opt-in `WARD_REMINDER_SWEEP_WORKER_ENABLED` setting, enabled only when its value is exactly `true`; missing, blank, or any other value leaves the worker disabled. Keep the existing `WARD_REMINDER_SWEEP_SECRET` exclusively for the protected HTTP trigger; it does not enable the worker.
- The in-process worker is supported only on infrastructure with a continuously available backend process or permanent worker/scheduler. The current sleep-capable Render deployment must keep using the external scheduler. If infrastructure has a durable external scheduler but no continuously running backend, retain that scheduler instead of enabling an in-process timer.
- When supported and enabled, schedule one run per UTC day and invoke the existing Bank reminder sweep operation directly. Do not call Ward's own HTTP endpoint, add a queue, or bypass the existing service limits and eligibility rules.
- Do not run a catch-up sweep at startup after downtime. The next scheduled invocation processes only occurrences still eligible under the existing sweep rules.
- Keep Bank lazy: when disabled, the worker must neither schedule nor eagerly load Bank. Loading Bank when an enabled worker is due is acceptable.
- Keep the protected manual `POST /bank/reminders/sweep.json` route unchanged. The worker, external scheduler, and manual route may overlap; the existing database-backed claims and delivery identity remain the correctness guard, with no exactly-once guarantee.
- Preserve the existing sweep's 100-preference, 500-attempt, and 60-second bounds; sequential delivery; no-op when email is disabled; fixed error codes; and count-only results. Reminders remain personal opt-in only; organizations and their members are not recipients. Do not change eligibility, delivery/retry/lease behavior, Calendar as the sole occurrence source, or Mail as the sole sender.
- Contain and safely log invocation failures without crashing the web server. Logs may contain counts, duration, and fixed error codes only, never personal, bill, financial, credential, or secret data.
- Record why alternatives are rejected or retained: self-HTTP invocation adds unnecessary secret/request-path dependencies; database-backed claims make overlapping instances safe without a distributed scheduler/leader election; catch-up risks stale email bursts; eager Bank loading violates the memory/laziness constraint; and the external scheduler remains the fallback where no permanent backend worker exists.
- The worker does not need `WARD_REMINDER_SWEEP_SECRET`: it can be enabled while the HTTP trigger is off. Today `FRONTEND_BASE_URL` is required only when that secret is set (`backend/src/bank/reminders/reminder.config.ts`), but reminder mails build their links from it, so an enabled worker with a blank `FRONTEND_BASE_URL` must also fail boot.
- The existing statements that an unset secret turns reminders off become true only while the worker is disabled; the spec must say so, and the Fold map must carry that change into the permanent docs.
- One scheduled run makes exactly one sweep call. It does not loop while `has_more` is true, unlike the external scheduler procedure. The spec documents the consequence: with more than 100 enabled preferences (or when the attempt or time bound is hit), the remaining owners wait for a later scheduled or manual call.
- The run time is fixed at 09:00 UTC, with no setting for it. A process started after that time waits for the next day.
- A failed run is not retried inside the process; the next scheduled run follows the existing rules.
- The supported-deployment gate is the operator's explicit opt-in flag plus the documented preconditions. The backend does not detect the hosting platform.
- Shutdown cancels the pending schedule and starts no new run. No new drain or wait mechanism is added; an interrupted run relies on the existing lease and retry rules.
- The spec states the scheduling contract and does not mandate a scheduling library.
- The configuration documentation expected from implementation includes `.env.dev.sample` and `docs/agents/environment-variables.md`.
- This issue changes only the spec files and `docs/agents/specs.md`; the permanent docs change with implementation and fold.

## Scope boundaries

**In scope:** a default-off NestJS in-process UTC daily trigger for the existing sweep; configuration validation and documentation; supported deployment gate; lifecycle, error, shutdown, and overlap behavior; Bank laziness; preserved manual HTTP operation; and tests for these contracts.

**Out of scope:** enabling this on current Render; changing hosting infrastructure; modifying reminder preferences, recipients, eligibility, email content, retry policy, delivery identity, API behavior, database tables, or sweep limits; adding a queue, distributed lock/leader election, event/listener correctness path, new module, or exactly-once guarantee; catch-up/backfill; and removing or changing the protected endpoint or its secret contract.

## Spec structure

Create the hub and these concern-based parts (adjust titles only if needed, without changing their coverage):

1. `worker-contract.md` — scope, deployment support gate, UTC cadence, missed-run semantics, direct invocation, preserved sweep/API contract, overlap and idempotency guarantees, and exclusions.
2. `configuration-and-lifecycle.md` — exact default-off configuration semantics, supported/unsupported deployment behavior, lazy module loading, startup/shutdown, bounded run behavior, and failure containment.
3. `operations-and-testing.md` — rollout and external-scheduler fallback/overlap, required operational checks and safe logging, and the test matrix covering configuration, scheduling, downtime, laziness, invocation, failure, overlap, and regression behavior.

The hub file (`specs.md`) must summarize goal, product decision, scope, parts, and the intended implementation sequencing. Every part must contain applicable `Reference` links using GitHub web URLs and a `Required tests` section. Do not invent unresolved product choices: if a detail is genuinely not specified in #435 or the permanent contract, choose the least-risk compatible option and document it, or record a focused enhancement question rather than silently changing existing behavior.

## Fold map and indexing

- Set the hub's `Status` to `Ready`: #435 already settles product and operational scope and explicitly says no spec-enhancement issue is needed. Do not create an enhancement issue merely to satisfy a `Drafting` status.
- Set `Origin` to bare `#435` and `Folded by` to bare `#455` in the pipeline hub fields.
- Start a complete `## Fold map`: map every hub section other than `Parts` and `Fold map`, and every listed part, to the durable destination(s) under `docs/agents/` or to `drop` with a reason. Use current destinations: Bank reminder contract in `docs/agents/modules/bank/bills.md`, scheduler operations in `docs/agents/deployment.md`, and config details in `docs/agents/environment-variables.md`. Map transitional spec-only content to `drop` with a reason.
- Add the feature row to `docs/agents/specs.md` with status `Ready`.

## Acceptance criteria

- The hub and all listed parts exist at the path above, follow the pipeline hub field and part conventions in `docs/agents/specs.md`, and link each other correctly.
- The spec records all decisions above, the relevant alternatives rejected by #435, edge cases and failure behavior, compatibility, security/privacy and 512 MB memory/laziness constraints, operational rollout, and test expectations.
- The Fold map covers all required hub sections and every part, and points to the appropriate permanent docs or explains why content is dropped.
- The hub status and index row are `Ready`; `Origin` is `#435`; `Folded by` is `#455` (bare issue numbers, no added words).
- `docs/agents/specs.md` has the indexed feature row.

## Dependencies

None. The implementation split (#454) follows once this spec is ready; #455 folds it after implementation issues are complete.


## Autonomous decisions

- **Secret and worker enablement:** the worker runs without `WARD_REMINDER_SWEEP_SECRET` (the issue states the secret is exclusively for the HTTP trigger and does not enable the worker).
- **Frontend base URL:** an enabled worker with a blank `FRONTEND_BASE_URL` fails boot (existing convention in `reminder.config.ts`; reminder links depend on it).
- **Calls per scheduled run:** one sweep call, no `has_more` loop (the issue and #435 say one run per UTC day and that unfinished work resumes in a later scheduled or manual call).
- **Run time:** fixed at 09:00 UTC, not configurable (assumption: smallest scope; #435 names no hour).
- **Failed run retry:** none inside the process (assumption: smallest scope).
- **Deployment support gate:** the opt-in flag and documented preconditions, no platform detection (assumption: smallest scope).
- **Shutdown:** cancel the pending schedule, add no drain mechanism (assumption: smallest scope; existing lease semantics cover an interrupted run).
- **Scheduling library:** not mandated by the spec (assumption: easiest to revert; the spec describes contracts, not implementation).
- **Hub status:** `Ready`, not `Drafting` (the issue states it; no enhancement issue is open).
- **Hub closing sections:** the hub, like each part, ends with `Reference` and `Required tests`, mapped to `drop` in the Fold map (convention in `docs/agents/specs.md` and the existing pipeline hub).
- **Files changed by this issue:** the spec files and `docs/agents/specs.md` only (assumption: smallest scope).
- **New top-level folder:** not applicable (`docs/agents/specs/` already exists and belongs to the architect).

## Follow-ups

- A single daily call handles at most 100 preferences. If Ward grows past that, decide whether the in-process worker should repeat calls while `has_more` is true, up to a fixed limit.
- The doc comment in `backend/src/bank/reminders/reminder-sweep.service.ts` still points to the removed `docs/agents/specs/bill-reminders/delivery.md`.
