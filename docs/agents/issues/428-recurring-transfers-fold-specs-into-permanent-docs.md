## Description

Last issue in the specs-first pipeline for [Epic #228: Recurring / scheduled transfers](https://github.com/darthjee/ward/issues/228). Fold the accepted recurring-transfer contract into permanent project documentation, create only follow-up epics explicitly deferred by the accepted spec, remove the temporary spec folder and move its hub row to Completed.

The temporary source of truth will be [`docs/agents/specs/recurring-transfers/specs.md`](https://github.com/darthjee/ward/blob/main/docs/agents/specs/recurring-transfers/specs.md). Follow its Fold map and the pipeline lifecycle in [`docs/agents/specs.md`](https://github.com/darthjee/ward/blob/main/docs/agents/specs.md).

**Dependencies:** this is blocked until #427 is closed, all implementation issues created from the accepted spec are complete, and the hub Status is `Ready` or `Implementing`. Run the spec-fold preflight before editing permanent docs.

## What needs to be done

1. Verify the spec and implementation issues are complete and no unresolved decision or implementation drift remains.
2. Check hub/part Fold map coverage and every destination.
3. Fold lasting contract into the permanent Bank module, route, deployment and other docs named by the spec, with required provenance footers.
4. Create the GitHub epics explicitly listed under the spec's Future epics section and record their URLs in the Completed spec entry; avoid duplicates.
5. Delete `docs/agents/specs/recurring-transfers/` and move its index entry from Active to Completed in the same change.
6. Review links, references, status, provenance and the final docs-only diff.

No implementation source or migrations are changed in this issue.

## Scope boundaries

**In scope:** durable Bank transfer-schedule, recurrence, lifecycle, ownership/security, route/UI, execution/operations and cache decisions from the accepted spec; docs index lifecycle; explicitly deferred follow-up epics.

**Out of scope:** implementation changes, new unapproved product decisions, undocumented follow-up epics, copying transient test matrices into permanent docs, retaining the temporary spec after a successful fold, or changing existing manual-transfer/Bill recurrence behavior.

## Fold requirements

- Use the accepted spec's Fold map exactly; do not independently choose destinations.
- Preserve nominal/effective date and recurrence semantics, schedule ownership, occurrence idempotency and generated-pair compatibility as implemented and accepted.
- Document the external protected sweep and operational secret only if actually implemented/configured.
- Add a provenance footer to each permanent section receiving folded content:

  `> Folded from spec `docs/agents/specs/recurring-transfers/specs.md` by #428.`

- Drop testing/delivery-only details unless the Fold map explicitly assigns them a durable destination.
- Create the spec's Future epics at fold time, unless an equivalent epic already exists; link the existing one rather than duplicating it.

## Preflight

Before folding, verify:

- #427 and every implementation issue from the spec are closed/complete.
- Hub Status is `Ready` or `Implementing`, never `Drafting`.
- Every hub section and every part section is covered by the Fold map.
- No accepted decision has drifted in implementation without being reconciled in the spec.
- Future epics are enumerated and each is sufficiently described to seed a GitHub epic.
- Index removal, folder deletion and Completed row move can be made in the same PR.

## Acceptance criteria

- [ ] All spec and implementation dependencies are complete and preflight passes.
- [ ] Every lasting Fold map decision is in the correct permanent document with provenance.
- [ ] Implementation-only test matrices and transient details are not copied as policy.
- [ ] All and only spec-listed Future epics exist, with no duplicates, and their URLs are recorded.
- [ ] The feature folder is deleted and its row moved from Active to Completed in the same change.
- [ ] No implementation source or migration changes are included.
- [ ] Links, indexes and provenance are verified.

## Responsible agent

**architect**, with **backend**, **frontend**, **data-access**, **security** and **infra** review for documentation fidelity.

## Resolved fold choices

- Create exactly one follow-up epic titled **Calendar preview of scheduled transfers** from the spec's Future epics entry. Make it a child of Epic #228, and first check for an equivalent existing epic (including a differently titled issue); link an equivalent instead of duplicating it. Do not create any other follow-up work.
- The epic must preserve the spec's stated constraints: derive dates using the accepted recurrence rules, write no ledger rows, keep scheduled transfers out of bill totals and reminders, and leave Calendar range/occurrence caps unchanged. Link the permanent folded documentation rather than relying on the temporary spec after this issue is complete.
- In the Completed specs row, record the follow-up epic URL in the Follow-up epics column and link the permanent destination docs from the Fold map. Keep the row as a concise index, not a second copy of the feature contract.
- Use the implementation issues and merged code as the fidelity check for operational details: document the protected sweep and secret only if implemented/configured. If the preflight finds a real unresolved contract or implementation drift, stop the fold and raise a question rather than documenting a guess.
