## Context

Part of Epic #92. The spec written by #430 has its hub at `docs/agents/specs/investment-valuation-history/README.md`. The pipeline tooling (spec pointers and `spec_fold_check`) accepts only `specs.md` or `<topic>.md`, so the fold issue #429 stopped with a blocking question. This goes first, before the backend and frontend implementation issues.

## What needs to be done

- Rename `docs/agents/specs/investment-valuation-history/README.md` to `specs.md`.
- Fix every link to the old path, including the Active specs row in `docs/agents/specs.md` and any link from the spec parts.
- Set the hub `Status` and the Status column of its row in `docs/agents/specs.md` to `Implementing` (the implementation issues of #92 now exist).
- Edit the body of #429 so its links and its provenance footer text name `specs.md`.

## Scope boundaries

Documentation only. No change to spec decisions, no code, no migration. The blocking question on #429 is answered and #429 re-queued by the maintainer, once the implementation issues are complete.

## Enhancement decisions

- **Canonical path and links:** use `docs/agents/specs/investment-valuation-history/specs.md` as the sole hub path. Link directly to `specs.md` from the Active specs row (not to the directory), and update any hub pointers, links, or textual path references in the spec parts and #429. In #429, update the Fold map fragment link to `specs.md#fold-map` and the provenance footer path to `docs/agents/specs/investment-valuation-history/specs.md`.
- **Scope and alternatives:** perform a rename and reference updates only. Do not preserve a README redirect/copy or alter the spec's decisions; `specs.md` is the tooling-compatible canonical filename.
- **Compatibility and verification:** implementation issues #457 and #458 already exist, so `Implementing` is the correct pipeline status. Verify all repository references resolve and search for stale README hub paths; do not modify closed/historical issue #430.
- **Module, data, security, performance, and caching:** not applicable to this documentation-only issue; do not change application behavior, data, security rules, dependencies, or cache policy.

## Acceptance criteria

- [ ] The hub is at `docs/agents/specs/investment-valuation-history/specs.md` and no link to the old path remains in the repository.
- [ ] Hub and index status are `Implementing`.
- [ ] The Active specs row links directly to `specs.md`.
- [ ] #429 names the new path in every hub reference, including the Fold map link and provenance footer.
- [ ] No spec decisions, production code, migrations, or unrelated historical issues are changed.

## Responsible agent

**architect**.

## Autonomous decisions

- **Edge case, blocking question on #429:** leave the `## Blocking questions` section of #429 and its labels untouched, including the old path quoted in the question. It is a record, not a hub reference, and answering and re-queueing belong to the maintainer.
- **Edge case, folder link in #429:** point the "the pipeline spec" link, which targets the spec folder, at `specs.md` too (assumption: this reads "every hub reference" as covering it).
- **Naming convention docs:** do not change the `README.md` wording under Conventions in `docs/agents/specs.md` (assumption: the smallest scope is this one spec; recorded as a follow-up).
- **Verification, mentions of the old path:** the "no link to the old path remains" criterion covers links and hub references, not text in this issue's own issue and plan files that describes the rename (assumption: those files must name the old path to state the task).
- **New top-level folder and owner:** not applicable (no folder is created; `architect` already owns `docs/agents/`).

## Follow-ups

- The Conventions section of `docs/agents/specs.md` asks for one `README.md` per feature, while `AGENTS.md` and the pipeline tooling use `<topic>.md` or `<topic>/specs.md`. The next spec written from that convention would hit the same problem.
