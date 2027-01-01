**Spec hub:** [docs/agents/specs/recurring-transfers/specs.md](docs/agents/specs/recurring-transfers/specs.md)

## Context

Part of Epic #228: Recurring / scheduled transfers. The implementation boundaries are not decided yet; they will come from the accepted spec.

This is the implementation split for #228. The spec is written by #427. The spec hub is the path in this issue's `**Spec hub:**` pointer.

## What to do

- Once the hub is `Ready`, run `/arcanum-split-issue` on this issue. That is the spec-driven split: it breaks the work into implementation issues that implement the spec's sections. Expected boundaries are the backend schedule/API, the backend protected sweep and the frontend, unless the spec shows a better split.
- Set the hub's `Status` to `Implementing`.

## Acceptance criteria

- The hub's `Status` is `Implementing`.
- This issue has been split into implementation sub-issues that carry the same pointer.

## Dependencies

- Blocked by #427.
- Blocks #428.


## Order of work

1. #427 is closed and the hub is `Ready`, so the split can run.
2. Run the spec-driven split while the hub is `Ready`. It creates the implementation issues and makes the fold issue #428 blocked by each of them. It never commits.
3. In this issue's own docs PR, set the hub's `Status` to `Implementing`, and change the Status column of the spec's row in `docs/agents/specs.md` in the same PR (see [Status](https://github.com/darthjee/ward/blob/main/docs/agents/specs.md#status)).

## Split boundaries

Starting point for the split, following the spec:

| Implementation issue | Covers | Order |
| --- | --- | --- |
| Backend schedule and API | Data model and migration, recurrence, lifecycle, owner-scoped routes, the `schedule_id` transaction marker | First |
| Backend protected sweep | Sweep route and guard, shared transfer writer split, retries, post-handler cache invalidation, `WARD_TRANSFER_SWEEP_SECRET` (including `.env.dev.sample`) | After schedule and API |
| Frontend | Bank menu, list, form, detail and ledger marker | After schedule and API |

Each implementation issue takes the tests of its own area from the spec's `testing.md`.

The split records coverage per non-`drop` row of the hub's Fold map. Expected mapping:

| Fold map row | Covered by |
| --- | --- |
| hub: Product decision | Schedule and API, sweep, frontend |
| `model.md` | Schedule and API |
| `recurrence.md` | Schedule and API (the sweep reuses its rules) |
| `lifecycle.md` | Schedule and API; sweep (account changes when due); frontend (states and actions) |
| `api-ui.md` | Schedule and API (routes); frontend (screens) |
| `execution.md` | Sweep |
| `security-operations.md` | Schedule and API (ownership, roles, caching); sweep (secret, invalidation, deployment contract); frontend (role-based controls, escaped text) |

## Running the split

- `/arcanum-split-issue` is an interactive dialogue, so the maintainer runs it. The docs PR follows it: while the implementation sub-issues do not exist, the hub stays `Ready`.
- If the split finds a spec gap that cannot be implemented or waived, it ends as declined and a spec enhancement issue is opened instead. The hub is not set to `Implementing` then.

## Scope

- **In scope:** the spec-driven split, and the status change in the hub and in the spec index.
- **Out of scope:** application code, migrations, spec decisions, folding the spec (#428) and provisioning the external scheduler (a maintainer task described by the spec).

## Acceptance criteria for the split

- Every spec unit is covered by an implementation issue or explicitly waived.
- The Status column of the spec's row in `docs/agents/specs.md` is `Implementing`, matching the hub.
- The PR changes documentation only.

## Autonomous decisions

- **Scope boundaries:** split and status change only; no code and no spec changes (the issue body states this work).
- **Alternative solutions:** spec-driven split, not a manual or flat split (stated in the issue body).
- **Split boundaries:** three implementation issues, backend schedule/API, backend sweep and frontend (the issue expects them and the spec's parts support them).
- **Sequencing:** schedule/API first, sweep and frontend after it and independent of each other (stated in the spec hub).
- **Edge cases:** the hub's `Status` changes only once the implementation issues exist (convention in `docs/agents/specs.md`).
- **Backward compatibility:** not applicable (documentation and issue tracking only).
- **Testing strategy:** coverage check of the spec-driven split and review of the docs-only diff; feature tests belong to the implementation issues (assumption: smallest scope for a split issue).
- **Performance and security:** not applicable (no code changes; the spec defines them for the implementation issues).
- **Owning module:** `bank` only, no new module (stated in the spec).
- **Data sensitivity and ownership:** not applicable here (no data is touched; the spec's ownership rules apply to the implementation issues).
- **Memory footprint:** not applicable (no runtime change).
- **Caching:** not applicable (no new route in this issue; the spec classes each route and warms none).
- **Who runs the split:** the maintainer, interactively, before the docs PR; the status never changes without the sub-issues (the split skill asks for confirmation, and `docs/agents/specs.md` defines `Implementing` as "the implementation issues exist").
- **Shared account rules:** the account eligibility rules behind `blocked_reason` and the sweep's `suppressed` reasons are written once by the schedule and API issue and reused by the sweep (assumption: avoids two copies of one rule, and follows the sequencing).
- **External scheduler:** no implementation issue provisions it; the sweep issue only delivers the route it calls (the spec makes it a maintainer task).
- **Investment valuation history:** no blocking edge to that feature (`lifecycle.md` puts the classification in the shared writer, so the implementation order does not matter).
