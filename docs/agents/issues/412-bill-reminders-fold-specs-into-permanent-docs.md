## Description

Last sub-issue of [Epic #99: Bill reminders / notifications](https://github.com/darthjee/ward/issues/99). Fold the accepted bill-reminder specification into permanent project docs, create only the follow-up epics explicitly deferred by that spec, remove the temporary spec folder and move the spec hub row to Completed.

The temporary source of truth is [`docs/agents/specs/bill-reminders/README.md`](https://github.com/darthjee/ward/blob/main/docs/agents/specs/bill-reminders/README.md). This issue follows its [Fold map](https://github.com/darthjee/ward/blob/main/docs/agents/specs/bill-reminders/README.md#fold-map) and the pipeline lifecycle in [`docs/agents/specs.md`](https://github.com/darthjee/ward/blob/main/docs/agents/specs.md).

**Dependencies:** blocked until #409 is closed, #410 and #411 are merged and their implementation docs/tests are stable. The fold may run only from a spec hub whose Status is `Ready` or `Implementing`, never `Drafting`, and only after the spec-fold preflight passes.

## Problem

Temporary feature specs must not outlive implementation. Durable reminder policy should become discoverable in Bank, Mail, route, UI and deployment docs, while implementation-only test matrices and delivery-internal details must not become permanent product contracts. The fold must also preserve provenance and create explicit epics for deferred concerns rather than silently losing them.

## Chosen solution

Run a docs-only fold, in this order:

1. Verify #409, #410 and #411 are complete and no implementation PR changed an accepted spec decision.
2. Run the `spec_fold_check` preflight over the bill-reminder hub and every listed part.
3. Fold every lasting `Fold map` destination into permanent docs, adding the required provenance footer to each edited section.
4. Create the GitHub epics explicitly listed in the spec's Future epics section and record their URLs in the Completed row.
5. Delete `docs/agents/specs/bill-reminders/` and remove it from the Active specs table.
6. Add it to Completed specs with its permanent destinations and follow-up epic links.
7. Verify every new permanent doc link, status and Reference/footer convention.

No implementation source or migration is changed in this issue.

## Scope boundaries

**In scope**

- Permanent Bank Bills, Calendar, ownership and UI documentation.
- Permanent Bank route/API documentation.
- Permanent Mail template/delivery documentation.
- Permanent deployment and environment-variable documentation for the accepted external sweep secret/scheduler, only when the implementation actually uses one.
- Auth organization wording needed to state that organizations have no reminder recipient setting in MVP.
- Completed-spec index entry and active-row removal.
- Future epics named by the spec.
- Provenance footers for folded sections.
- Link/index consistency and a final docs-only diff check.

**Out of scope**

- Backend or frontend implementation changes.
- Entity/migration/code/template additions or fixes; those belong back in #410 or a follow-up implementation issue.
- Unapproved changes to reminder policy, lead dates or recipient scope.
- A new organization-recipient design unless a deferred epic is first intentionally created after fold.
- Per-bill preferences or custom lead windows.
- Push/SMS or notification-center implementation.
- Automated organization fan-out or cross-owner Calendar delivery.
- Card statement reminders (#91).
- Keeping the temporary spec folder, even partially, after a successful fold.
- Folding implementation test matrices and transient response examples as permanent policy.

## Fold destinations

Use the spec Fold map exactly:

- `hub: Goal, Scope, Decision summary` → `docs/agents/modules/bank/bills.md`.
- `model.md`: Preference model and Delivery model → `docs/agents/modules/bank/bills.md` and `docs/agents/modules/bank/bills/payments.md`.
- `model.md`: Eligibility and migration → `docs/agents/modules/bank/bills/calendar.md`.
- `delivery.md`: Sweep and trigger → `docs/agents/modules/bank/bills.md` and `docs/agents/deployment.md`.
- `delivery.md`: Mail template and delivery outcomes → `docs/agents/modules/mail.md`.
- `api-ui.md`: API contract → `docs/agents/backend/routes/bank.md`.
- `api-ui.md`: UI contract → `docs/agents/modules/bank/ui.md` and/or `docs/agents/modules/bank/ui/calendar.md` only if the final implementation actually places settings there. The accepted MVP placement is personal My Account, so if it does not belong in Bank UI, record the actual permanent Auth account/UI destination instead.
- `security-operations.md`: Ownership and security → `docs/agents/modules/bank/bills.md` and `docs/agents/modules/auth/organizations.md`.
- `security-operations.md`: Trigger and deployment → `docs/agents/deployment.md` and `docs/agents/environment-variables.md`.
- `testing.md` → `drop`; implementation test matrices belong to implementation specs/code, not permanent docs.

Every permanent section receiving folded content ends with:

```text
> Folded from spec `docs/agents/specs/bill-reminders/README.md` by #412.
```

For a destination receiving content from a part rather than the README, the implementation may point prose at the README but not copy a transient status or test matrix into permanent docs.

## Permanent contract to fold

Do not shorten or contradict these accepted decisions:

- Personal explicit opt-in, default disabled, lead `3`, choices `3/7/14`.
- No organization recipient preference or organization bill reminder.
- Nominal due dates govern eligibility; effective weekend dates affect display only.
- Paid/skipped/archived/hidden/missing occurrences never send.
- Delivery identity keys user/source/kind/account/bill/nominal date/lead window as implemented.
- Sent state is terminal; failed state retries only under the accepted bounded policy.
- A protected external UTC-daily sweep is the trigger; no correctness-critical timer/listener.
- Mail use is direct `MailService.sendEmailTemplate` and existing Mail disabled/config behavior is authoritative.
- Preference GET is `user-scoped`; preference PATCH is `never`; sweep is `never` and not Navi-warmable.
- No deploy backfill and no catch-up after the lead window closes.
- Recipient/Bill/SMTP secrets never enter logs or API/sweep responses.

If implementation tests or code expose a material deviation, stop and reconcile #410/#411 or update #409 before folding. Do not silently encode an implementation drift as permanent policy.

## Preflight: `spec_fold_check`

Before folding, verify:

- The hub Status is `Ready` or `Implementing`, never `Drafting`.
- #409 is closed and #410/#411 are merged/closed.
- Every `##` section in the hub and every part is covered by the Fold map.
- Every Fold map destination exists or is intentionally created.
- `testing.md` and implementation-only operational response details are excluded.
- No implementation PR has changed an accepted spec decision without updating the spec.
- Future epics are enumerated and have enough scope to seed GitHub epics.
- The only spec lifecycle edits will be this fold, before deletion, in the same PR.

A current repository preflight command is not named by the docs. Therefore use a manual coverage check and a final `rg`/diff review until the project adds an executable check. Do not invent or run implementation tooling on the host.

## Future epics

Create one GitHub epic for each explicitly deferred concern at fold time:

1. **Organization-member reminder recipients and member opt-in policy** — organization scope, authority, recipient selection and opt-out policy.
2. **Per-bill reminder choices and custom lead windows** — per-Bill opt-in and custom scheduling; must not alter the MVP owner-wide preference contract.
3. **Push/SMS or notification-center delivery** — device/channel/provider contract; it remains separate from email delivery.
4. **Provider-internal scheduled worker** — an eventual provider cron/worker, only if Ward moves off Render or adds permanent scheduler infrastructure; must preserve idempotency and delivery state.

Create these epics without starting implementation sub-issues here. Record their URLs in the Completed specs Follow-up epics column. The fold issue's PR/diff may mention them but must not contain follow-up implementation work.

## Alternative solutions considered

- **Keep the spec folder and copy a duplicate contract forever** — rejected: temporary specs and permanent docs would drift.
- **Fold implementation test matrices unchanged** — rejected: tests are implementation guidance, not permanent product policy.
- **Do not create future epics** — rejected by the pipeline lifecycle: every explicit Future epic concern must be preserved.
- **Place organization member notifications in MVP docs** — rejected: no accepted recipient policy and the spec deliberately excludes organizations.
- **Mark the spec row Completed while leaving the hub active** — rejected: lifecycle requires removal and row move in the same PR.
- **Fold only code-adjacent docs** — rejected: data, routes, UI, security, cache and deployment have durable contract pieces.
- **Create speculative epics beyond the spec's Future epics** — rejected: `412` has no authority to invent roadmap items.

## Edge cases

- #410 or #411 is merged but #409 remains open: no fold; wait until #409 closes.
- Spec Status is `Drafting`: no fold; it must become `Ready`/`Implementing` before preflight.
- Implementation introduced a drift: reconcile decision/spec first, not permanent docs based on accidental behavior.
- Sweep secret was implemented under a different name: fold the real accepted/deployed name and source file, and update `.env` docs accordingly; never document placeholders not consumed by code.
- Mail reminder template is absent: do not mark the feature fully folded as implemented; return to #410/#411 or leave the template contract in draft if the implementation issue is incomplete.
- UI placement differs from My Account: fold the actual account route and remove speculative Bank UI copy.
- A future epic already exists: link the existing epic instead of creating a duplicate.
- Spec deletion and index edit must succeed together; no orphaned active row or broken local link.
- A permanent section already has provenance: append/update the one footer consistently; do not duplicate fold provenance for unrelated prior folds.

## Backward compatibility

- Permanent docs must preserve existing Bill, Calendar, payment, organization, Mail and route contracts.
- Existing historical issue pointers remain valid because issue descriptions are never edited as part of the fold.
- No existing docs or URLs are replaced solely to point to a deleted spec; durable destinations replace the temporary source of truth.
- The Completed row keeps #99 and sub-issue links for provenance.
- Existing `per-transaction-bill-link` and other active spec rows remain untouched.
- No implementation source or API shape changes in this PR.

## Testing strategy

- Preflight: hub/status/coverage/fold-map checks.
- Verify all folded permanent links resolve locally and `docs/agents/specs.md` has no Active row for the reminder spec.
- Verify four Future epic concerns have four existing/created GitHub epics and no duplicate speculative epics.
- Run repository docs link/path checks available in the project; do not install tooling or invoke host runtimes.
- Run any docs-specific validation through `docker-compose` if/when the project provides a command.
- Because this issue is docs-only, no backend/frontend unit/e2e suite is required unless implementation is discovered to need a correction.
- Final diff is docs-only plus GitHub epic metadata; temporary spec deletion is intentional.

## Owning module and data flow

- **Architect** owns the fold and permanent wording.
- **Bank** keeps Bill scope, model, Calendar, routes, UI and security policy.
- **Mail** keeps template/delivery semantics.
- **Auth** keeps organization and personal recipient-scope boundaries.
- **Infra/Deployment** keeps only the actual external scheduler and secret contract.
- No implementation module gains a new dependency or ownership role during the fold.

## Data sensitivity and ownership

- Fold only durable policy, not recipient addresses, Bill notes or delivery rows.
- Preserve personal-owner scope and organization exclusion.
- Keep sweep secrets, SMTP credentials and email bodies out of permanent examples/logging guidance.
- Record that recipient data and Bill financial details stay in their owning module and are never cross-module SQL joined.

## Performance and memory

- The fold adds no runtime code or dependencies.
- Permanent docs must retain the bounded 100-owner/500-attempt sweep limits if they are product/operational policy.
- No new always-on code, queue, cron process or frontend polling is introduced by the docs PR.

## Caching

- Permanent route docs must retain: preference GET `user-scoped`, preference PATCH `never`, sweep `never`, no Navi warm entry.
- No cache implementation or warm-up change belongs in this issue.

## Acceptance criteria

- [ ] #409, #410 and #411 are complete and #410/#411 are on the `main` branch/history intended for release.
- [ ] Spec Status is `Ready` or `Implementing` and `spec_fold_check` preflight passes.
- [ ] Every lasting section from the Fold map is folded into the listed permanent docs.
- [ ] Every receiving permanent section has the required provenance footer.
- [ ] `testing.md` implementation matrix is dropped, not copied into permanent docs.
- [ ] Bank, route, Mail, Auth organization, UI, deployment and environment docs contain no contradiction.
- [ ] External sweep trigger/secret is documented only if actually implemented and configured; no speculative variable is added.
- [ ] Exactly the four spec-named Future epic concerns have existing or newly created epics, no duplicates and no speculative new epics.
- [ ] Completed specs entry lists permanent destinations and Follow-up epic URLs.
- [ ] `docs/agents/specs/bill-reminders/` is deleted.
- [ ] The reminder row is removed from Active specs and added to Completed specs in the same PR.
- [ ] No implementation source, migration, template or test behavior changes.
- [ ] Final docs diff passes link/path/status/provenance review.

## Responsible agent

**architect**, with **data-access**, **backend**, **frontend**, **security**, **mail** and **infra** review only for docs fidelity.

