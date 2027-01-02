**Spec hub:** [docs/agents/specs/in-app-notification-center-delivery-of-bill-reminders/specs.md](docs/agents/specs/in-app-notification-center-delivery-of-bill-reminders/specs.md)

## Context

This issue folds the temporary spec for #434's Bank bill-reminder notification-center channel into permanent Ward documentation after implementation is complete. The spec is at the `**Spec hub:**` path below; its `## Fold map` is the authoritative map of lasting content and destinations. Preserve the existing email reminder behavior and all personal-only, security, privacy, bounded-sweep, and performance constraints while documenting the implemented channel.

## What to do

Follow the fold step order in `docs/agents/architecture/spec-pipeline.md#fold`:

1. Run the `spec_fold_check` preflight (#946) before editing anything. Do not proceed while it refuses.
2. Write each destination named in the hub's `## Fold map`, with its provenance footer ``> Folded from spec `<hub path>` by #<this issue>.``. Fold the final state, in present tense, never pasted verbatim. Create a map destination that does not exist yet.
3. Remove the spec files (or the topic directory) and the hub's row from `docs/agents/specs.md`, last.

Never rewrite historical issues. A re-run with the same map changes nothing and never duplicates folded content or a footer.

## Acceptance criteria

- `spec_fold_check` passes before the edits, and `spec_fold_check --verify` passes on the PR.
- Every destination in the `## Fold map` carries its provenance footer and documents the final behavior.
- No spec file and no `docs/agents/specs.md` row for the hub remain.

## Dependencies

Blocked by the spec-generation issue and every implementation issue created from the spec. The spec-driven split should create the implementation-to-fold blocking links.


## Fold notes

- The spec hub is `Ready`, its implementation issues (#465, #466, #467, #468) are closed, and the `spec_fold_check` preflight passed for it at the time of enhancement. Run it again before editing.
- The permanent docs already describe part of the channel (mostly the sweep). Update and merge that text instead of adding a second copy, and cover what is still missing or stale, such as the preference column and response shape, the notification table, the list and mark-read routes, per-channel reminder eligibility, the My Account control and the inbox page.
- Replace every link from `docs/agents/` into the removed spec directory (for example in `docs/agents/modules/bank/bills.md`) with permanent content or links to permanent sections.
- Where the spec and the merged code disagree, document what the code does.

## Solution

A documentation-only change, owned by `architect`.

- Beyond the notes above, the stale text includes the preference table and defaults and the `GET` response example (no `in_app_enabled`), the Calendar's reminder eligibility (email-only conditions) and the My Account section (a single email checkbox and email-only copy). `docs/agents/modules/bank/ui.md` has no inbox page or header link yet.
- Keep the existing headings of the destination docs, so that links to their anchors keep working, including links from other active specs.
- The `Deferred` list in `docs/agents/modules/bank/bills.md` links "push and SMS" to #434. #434 delivers only the in-app inbox, so push, SMS and device registration are out of scope there, with no open tracker.
- The `Reference` and `Required tests` sections of the spec parts are delivery notes and are not folded.

## Autonomous decisions

- **Push and SMS pointer:** document push, SMS and device registration as out of scope and stop presenting #434 as their deferred tracker (the spec and #434 exclude them, and the hub lists no future epic).
- **Provenance footers:** each section that receives content gets its own footer for this fold, added below any earlier footer, never replacing it (the spec pipeline's fold rules).
- **Doc anchors:** keep existing headings in the destination docs and add new sections or rows beside them (assumption: easiest to revert and breaks no link).
- **Spec-only sections:** the parts' `Reference` and `Required tests` sections are not folded (the hub's `## Fold map` drops them as delivery notes, and permanent docs hold behaviour).
- **Completed specs entry:** name #434 as the feature's origin in the epic column, with no follow-up epics (assumption: the hub has no `## Future epics` section, so there is none to create).

- **Scope boundaries:** documentation only, limited to the `## Fold map` destinations, the removal of the spec directory and `docs/agents/specs.md`; no code, test, configuration or behaviour change (the issue asks only for the fold).
- **Alternative solutions:** not applicable (the spec pipeline fixes how a fold is done).
- **Edge cases:** where the spec and the merged code disagree, the code wins, and a re-run never duplicates folded content or a footer (the spec pipeline's fold rules).
- **Specs index:** remove the hub's row from the active table and add a row for the feature under `## Completed specs`, listing the destinations (convention of earlier folds).
- **Code comments pointing at the spec:** leave the backend comments that cite the removed spec paths unchanged (convention: earlier folds left such comments, and the fold is documentation only).
- **Other active specs:** leave them in place; change one only if it links into the removed directory or states behaviour that this feature changed (assumption: smallest scope; the worker spec already covers both channels).
- **Backward compatibility:** existing email reminder documentation and earlier provenance footers are kept, with the in-app channel merged alongside (the issue requires preserving email behaviour).
- **Testing strategy:** `spec_fold_check` before the edits and `spec_fold_check --verify` on the PR, plus a check that no relative link in `docs/agents/` points into the removed directory (assumption: smallest check covering dead links).
- **Performance and security considerations:** not applicable to runtime (documentation only); the documented security, privacy and bounded-sweep constraints must match the code.
- **Owning module:** Bank owns the folded feature; no new module and no cross-module data access (stated by the spec).
- **Data sensitivity and ownership:** the docs keep the personal-owner-only rule, the item content limits and the logging restrictions (stated by the issue and the spec).
- **Memory footprint:** not applicable (no code or dependency change).
- **Caching:** no route or Navi change; document the existing cache classes, the invalidation and the accepted stale-list gap (stated by the spec).

## Follow-ups

- Backend source comments cite spec paths that folds have removed, across several features; they could be repointed to the permanent docs in one separate cleanup.
- `docs/agents/architecture/frontend.md` is not a `## Fold map` destination; its source tree does not mention the inbox page or the newer `RemindersClient` methods and could be updated separately.
