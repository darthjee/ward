**Spec hub:** [docs/agents/specs/provider-internal-scheduled-worker-for-the-reminder-sweep/specs.md](docs/agents/specs/provider-internal-scheduled-worker-for-the-reminder-sweep/specs.md)

## Context

Issue [#435](https://github.com/darthjee/ward/issues/435) defines the agreed goal and operational constraints for replacing the manual external daily reminder trigger with a Ward-managed scheduled worker only when Ward has suitable permanent worker infrastructure. Issue [#453](https://github.com/darthjee/ward/issues/453) generates the temporary, decision-complete spec at the hub linked above. The current Render deployment remains on the external scheduler unless and until the infrastructure preconditions are met.

This issue creates implementation issues from that Ready spec; it does not implement the worker or reopen its product and operational decisions. The spec is the source of truth for implementation scope and coverage.

## What to do

1. **Wait for the preconditions.** Do not split while #453 is still generating the spec, the hub is missing, its `Status` is `Drafting`, or any spec-enhancement issue is still open. Once the hub is `Ready` and all enhancement issues are closed, inspect the complete spec and its Fold map before creating issues. If it is not decision-complete or its map is incomplete, stop and resolve that gap through the spec workflow rather than guessing or expanding scope.
2. **Create a minimal, coherent set of implementation issues** that covers every non-dropped Fold-map unit. Group related units where they share an implementation boundary; do not mechanically create one issue per row. Ensure each unit is assigned exactly once, dependencies are explicit, and cross-cutting tests/documentation are included with the implementation work that owns them. No implementation issue may expand beyond the Ready spec.
3. Each implementation issue must link this spec hub and identify its assigned spec sections/Fold-map units, concrete scope and acceptance criteria, relevant dependencies, and required tests. Preserve the permanent-doc destinations in the Fold map; the implementation issues should update durable docs as required by the spec, while the final fold issue (#455) performs the prescribed final fold and cleanup.
4. Set the hub's `Status` to `Implementing` in the same change that creates the implementation issues.
5. Update #455's dependencies so it is blocked by every implementation issue created here. Do not start the fold until all implementation issues are complete.

## Constraints to preserve

- Keep the worker opt-in and disabled by default; do not enable it on the current Render deployment or change hosting infrastructure as part of this split.
- Preserve the existing Bank reminder sweep, lazy Bank loading, protected manual HTTP trigger, database-backed delivery claims, schedule and no-catch-up behavior, retry/lease semantics, eligibility, limits, and privacy constraints specified by #435 and the Ready spec.
- Do not create another enhancement issue solely to satisfy a `Drafting` state: wait for open enhancements to close. If genuine unresolved product decisions or missing coverage are found, pause and raise a focused spec-enhancement issue instead of making assumptions in implementation issue text.

## Acceptance criteria

- The referenced hub exists, is `Ready`, and has a complete Fold map before splitting begins.
- The implementation issues collectively cover every non-dropped Fold-map unit exactly once; dropped units are not implemented, and no work exceeds the spec.
- Issues are grouped into the smallest coherent set of independently actionable work, with dependencies, spec pointers/sections, acceptance criteria, and required tests clearly stated.
- #455 is blocked by all created implementation issues.
- The hub's `Status` and its row in `docs/agents/specs.md` are `Implementing`.
- The current deployment remains on its external scheduler; this issue does not enable or implement the worker.

## Dependencies

Blocked by #453 (spec generation). Any spec-enhancement issues opened during review must also be completed before the hub is Ready and this split can proceed. #455 is downstream and must depend on all implementation issues created here.

## Solution

### Readiness at refinement time

#453 is closed, the hub is `Ready`, no spec-enhancement issue for this spec is open, and the Fold map covers every hub section and every `##` section of the three parts. Re-check this before splitting.

### Deliverables

1. **One implementation issue** for the whole worker, carrying the `**Spec hub:**` pointer and `**Implements:**` links to the three parts, containing:
   - **Code (`backend`):** the `WARD_REMINDER_SWEEP_WORKER_ENABLED` setting and boot validation, then the in-process worker (09:00 UTC schedule, single direct sweep call, lazy Bank loading, shutdown, failure containment and logging).
   - **Documentation (`architect`):** `.env.dev.sample`, `docs/agents/environment-variables.md`, `docs/agents/deployment.md` and `docs/agents/modules/bank/bills.md`, including every statement about an unset secret and the removal of the worker from the bills list of deferred concerns.
   - **Tests:** the test matrix in `operations-and-testing.md` and each part's `Required tests`, including MySQL integration coverage for overlap; existing reminder specs keep their expectations. Backend tests, lint, type check and build run through Docker Compose.
   - **Review:** `security`, because the change adds a trigger for email delivery and a logging surface.
   - **Dependencies:** blocked by #454; blocks #455.
2. **Spec status:** one PR from this issue sets the hub's `Status` and its row in `docs/agents/specs.md` to `Implementing`, in the same run that creates the implementation issue.
3. **Fold dependency:** update the `Dependencies` section of #455 to name the created implementation issue.

## Autonomous decisions

- **Number of implementation issues:** one (the spec requires tests in the same change as the behaviour and operator documentation shipping with it, and the worker is a single boundary that fits one PR).
- **Dropped Fold-map rows:** `drop` only means the text is not folded into permanent docs; the rules, sequencing, exclusions and required tests in those rows still bind the implementation issue, and it needs no fold deliverable for them (the hub's `drop` reasons are "delivery notes", "delivery framing" or "already in the permanent docs").
- **Timing relative to infrastructure:** the implementation issue may be built and merged while Ward is still on Render; only enabling the worker waits for the preconditions (the spec's implementation sequencing states this; it takes precedence over the stricter "do not implement this while on Render" wording in #435).
- **Same change as issue creation:** the hub and index status edits are this issue's only repository change; creating the issue and updating #455 happen on GitHub in the same run (assumption: smallest scope).
- **Scheduling library:** left to the implementation issue's plan (the spec fixes behaviour, not a library).
- **New top-level folder:** not applicable (none is introduced).

## Follow-ups

- #435 still says the worker must not be implemented before permanent infrastructure exists, while the Ready spec allows merging it disabled. Align the wording of #435 if that is not intended.
- The doc comment in `backend/src/bank/reminders/reminder-sweep.service.ts` still points to the removed `docs/agents/specs/bill-reminders/delivery.md`; it can be corrected along with the implementation.
