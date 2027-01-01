**Spec hub:** [docs/agents/specs/in-app-notification-center-delivery-of-bill-reminders/specs.md](docs/agents/specs/in-app-notification-center-delivery-of-bill-reminders/specs.md)

## Context

Issue [#434](https://github.com/darthjee/ward/issues/434) establishes the product contract for adding a Bank bill-reminder notification-center channel beside the existing personal email channel. This issue defines the shared technical/product spec before implementation is split. Preserve the existing contracts in [Bank → Reminders](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/bills.md#reminders) and [Mail → Bill-reminder delivery](https://github.com/darthjee/ward/blob/main/docs/agents/modules/mail.md#bill-reminder-delivery).

The work is Bank-owned, personal-owner-only, lazy-loaded, bounded by the existing external sweep, disabled by default, and independent from email. SMS, push, organization recipients ([#432](https://github.com/darthjee/ward/issues/432)), and per-bill choices ([#433](https://github.com/darthjee/ward/issues/433)) are out of scope. Do not create follow-up issues for #432 or #433; they already have their own tracking.

## Goal

Create a decision-complete, concern-based spec that lets implementation issues be worked independently without weakening existing email, eligibility, ownership, cache, privacy, or sweep behavior. The spec records decisions and observable contracts, not code-level implementation steps.

## Decisions to carry into the spec

- Keep the feature specific to Bank bill reminders; do not introduce a generic notification platform, new always-on module, worker, timer, queue, provider, or dependency.
- Treat email and in-app delivery as independent opt-in channels. Preserve all existing email preference, content, retry, delivery identity, and history behavior. The in-app channel starts disabled for existing and new users.
- Retain the existing reminder eligibility, one-reminder-per-occurrence identity, personal-owner-only rule, nominal due-date logic, protected external sweep, and existing bounded sweep limits. Do not send catch-up items for ineligible occurrences.
- Persist in-app delivery/idempotency independently from email. A retry or concurrent sweep must not create duplicate inbox items. Inbox read/clear state must never reset or erase delivery idempotency.
- Prefer an additive extension to the existing reminder preference for the independent in-app toggle, unless inspection of the implementation contract reveals a concrete reason a separate preference store is safer. In either case, missing preference state means disabled, reads do not create rows, and changing one channel does not alter the other.
- Keep an authenticated, personal-owner-scoped, explicitly bounded inbox API. Clients cannot submit owner IDs or create arbitrary notification content. GET is `user-scoped`; writes and sweep are `never` cached; do not add Navi warm-up.
- Include only the approved minimum display data (bill/account label, nominal due date, amount/currency when available, and Bank calendar link). Never expose notes, tax IDs, account numbers, delivery attempts/errors, recipient data, or internal owner IDs.
- Resolve exact route, table/identity, pagination, response, and read-state contracts in the spec, following existing Bank route conventions. Preserve uniform 404 behavior for organization/inaccessible contexts where applicable, JWT owner context, strict input validation, and CSRF protections.
- Document the preference-change/sweep race explicitly: the sweep must recheck the preference before claiming an attempt where practical; a delivery already committed/in progress cannot be recalled. Define how failed delivery retry and retention interact with read/clear behavior without changing email retry semantics.

## What to do

- Create the hub and concern-based parts at the path in this issue's `**Spec hub:**` pointer. Cover product behavior; preference and data model; independent delivery, uniqueness/idempotency, retries and sweep interaction; authenticated API and privacy/security contract; and frontend interaction.
- Base decisions on #434 and the existing permanent bill-reminder docs. Resolve exact route/table and response contracts so later implementation issues can be independently worked from the spec. Include the preference-race boundary and ensure inbox read state cannot reset delivery idempotency.
- Name ownership boundaries and required tests; avoid prescribing code-level implementation steps.
- Start the hub's `## Fold map`, mapping every hub section and every part to durable Bank, backend-route, and frontend documentation destinations, or to `drop` with a reason.
- Set the hub's `Status` to `Drafting` (or `Ready` if no enhancement issues are needed).
- Set the hub's `**Origin:**` to the bare `#434`, as the [pipeline-spec hub fields](https://github.com/darthjee/ward/blob/main/docs/agents/specs.md#hub-fields) require.
- Set the hub's `**Folded by:**` to the bare `#N` of the fold issue, with no other words. The fold issue is <!-- fold-issue -->#452<!-- /fold-issue -->.
- Add the row for the hub to `docs/agents/specs.md`.

## Scope boundaries

**In scope:** a reminder-specific in-app inbox, its independent preference and delivery state, an owner-scoped bounded list/read operation, concise bill reminder content, and frontend preference/inbox interaction.

**Out of scope:** SMS, push/device registration, organization or member recipients, per-bill preferences or custom lead windows, email changes, a general-purpose notification center/platform, arbitrary user-created notifications, automatic payment, a new scheduler/worker, and changes to reminder eligibility or sweep limits.

## Edge cases the spec must settle

- Disabled in-app preference with email enabled, and vice versa; either channel may fail without affecting the other.
- Concurrent and retried sweeps, a preference disabled/enabled during a sweep, and a delivery that succeeds externally before persistence completes.
- Bill becomes paid, hidden, deleted, archived, or otherwise ineligible before delivery; no new item should be created outside existing eligibility.
- Re-enable after disable, read/clear an item, or a change to the bill's display label: none may cause duplicate delivery for an already-claimed occurrence.
- Missing/removed recipient is relevant only to email; in-app delivery must not depend on Auth email availability.
- Empty inbox, first page / subsequent pages, malformed cursor or pagination input, and attempting to read another user's item.
- Amount unavailable and labels changed after creation; specify whether displayed content is a delivery-time snapshot or a live projection, without leaking removed or foreign-owner data.

## Compatibility, security, and performance

The migration is additive: do not rewrite existing email preferences/delivery records and do not opt users into the new channel. Keep existing email routes and response contracts unchanged unless an explicitly backward-compatible extension is justified. No cross-module SQL joins or physical cross-module foreign keys; use authenticated owner context and existing DI boundaries. Keep Bank lazy, avoid new always-on memory/dependencies, bound sweep and inbox queries, and add indexes appropriate to owner-scoped listing and occurrence uniqueness. Never log bill/reminder content, financial identifiers, credentials, recipient data, or sweep secrets. No public inbox route or cacheable write.

## Testing strategy

The spec must require tests for independent channel preference gates and defaults; occurrence eligibility and minimum payload; deduplication across retries/concurrent sweeps; preference races; failures in either channel without impact on the other; bounded owner-scoped inbox listing and read-state updates; inaccessible/organization contexts; strict validation, CSRF and cache headers; migration non-interference with email data; and frontend preference, empty/loading/unread/read states and calendar navigation. Verify that read/clear never reopens delivery eligibility.

## Acceptance criteria

- The hub exists at the pointer path and every listed part exists; all product decisions in #434 are represented without weakening existing email, eligibility, ownership, cache, privacy, or sweep contracts.
- Exact preference, occurrence identity, delivery/read-state, API, pagination, and frontend contracts are settled in the spec.
- The hub has a valid `Status`, complete `## Fold map`, and a `**Folded by:**` line naming the fold issue as a bare `#N`.
- Any unresolved decision that prevents implementation is explicitly listed as enhancement work; otherwise the hub is `Ready`.
- `docs/agents/specs.md` has the row for the hub.

## Dependencies

None.

## Autonomous decisions

- **Missing spec hub:** creating the hub and its parts is the deliverable of this issue, so their absence before implementation is expected and does not block it (answered below by the owner).
- **Deliverable:** documentation only: the hub, its parts and the `docs/agents/specs.md` row. No backend, frontend or permanent-doc changes (the spec records decisions, not implementation; the fold is #452).
- **Hub origin:** `#434` (the issue the spec came from, per the pipeline-spec convention).
- **Read and clear operations:** the required user operations are the bounded list and mark-read. No clear or delete operation is required; the spec still records that removing an item never recreates it (assumption: smallest scope that meets #434's acceptance criteria).
- **Open contract details:** route and table names, pagination shape, content snapshot versus live projection, and retention are settled by the spec author inside the constraints above, without a separate enhancement issue unless a choice truly blocks agreement (#434 states no enhancement issue is needed otherwise).
- **Owning agent:** `architect` writes the spec, consulting the specialists named in #434 as needed. No new top-level folder is introduced.

### Answered: discuss

> Spec not ready (REASON=missing): docs/agents/specs/in-app-notification-center-delivery-of-bill-reminders/specs.md does not exist (the issue declares a spec at that path; spec generation has not run yet). #450 is itself the Spec Generation issue for it: should refinement be skipped so it goes straight to implementation?

> Create the hub as part of this issue


## Follow-ups

- The fold (#452) should also update the "Out of scope" bullet in Bank → Reminders, which currently excludes a notification center or inbox.
