## Goal

Create the pipeline spec for Epic #433, making the agreed per-bill reminder contract a technical source of truth before implementation issues are written.

## Source of truth

Use the complete behavioral and product decisions in Epic #433 as the agreed input: https://github.com/darthjee/ward/issues/433. It already defines the owner-wide master switch, inherited defaults, per-bill opt-out/reset, 1–90 day overrides, supported bill identities, delivery idempotency, ownership/security, migration, caching, UI, tests, and exclusions. Preserve those decisions; do not reopen settled questions or expand scope.

## Work

- Create the hub `docs/agents/specs/per-bill-reminder-choices/specs.md` (originally written as `README.md`; see Autonomous decisions) and split out focused spec files as appropriate for model/data, API/security, sweep/delivery, and UI. The hub and parts are the deliverable of this issue, so their absence beforehand is expected and does not block it.
- The pipeline hub must use the required fields:
  - `Status: Ready` (there are no open enhancement issues; the source issue already resolves the product questions).
  - `Origin: #433`.
  - `Folded by: #446`.
- Include a complete `## Fold map` mapping every hub section and every part/section to permanent `docs/agents/` destinations or an explicit `drop` reason. Include the required `## Parts` section if there is more than one spec file.
- End every spec file with `Reference` (GitHub web URLs only, never local paths) and `Required tests` sections.
- Add the feature to the Active specs table in `docs/agents/specs.md`, with status `Ready` and a link to the hub.
- Validate the proposed backend/frontend/documentation implementation boundaries and natural sequencing against the issue. The spec should be sufficient for implementation tickets to be written without inventing product behavior.

## Sequencing

This is the specs-first stage. Do not create implementation issues in this issue. Once the spec is ready, create the implementation issues as the next stage, each pointing to the relevant spec parts; keep the fold issue #446 as the final issue in the feature lifecycle. Implementation tickets must not contradict or duplicate decisions in #433.

## Acceptance criteria

- [ ] Pipeline spec files capture all agreed #433 decisions with no unresolved product questions.
- [ ] Hub metadata and Fold map comply with `docs/agents/specs.md` conventions; fold target is #446.
- [ ] Active specs index links to the new hub with status `Ready`.
- [ ] Every spec file has a GitHub-URL-only Reference section and Required tests section.
- [ ] Spec supports clear, independently workable implementation tickets, with shared contracts and sequencing explicit.
- [ ] Documentation checks pass.

## Origin

Epic #433: https://github.com/darthjee/ward/issues/433

## Autonomous decisions

- **Hub file name:** `specs.md`, not `README.md` (the pipeline tooling accepts only `specs.md` or `<topic>.md` as a hub, so a `README.md` hub could not be folded by #446; #456 renamed a hub for this reason).
- **Deliverable and files changed:** the spec hub, its parts and the `docs/agents/specs.md` row only; no code and no permanent-doc changes, which belong to implementation and to the fold #446 (assumption: smallest scope).
- **Delivery channel:** bill-level settings apply to the email reminder only; `enabled` is the email master switch, and the in-app channel of #434 keeps using the owner's `lead_days` and ignores bill settings (#433 scopes this to reminder emails and excludes notification-center delivery).
- **Coexistence with the #434 and #435 specs:** both features change or call the same sweep, so the spec names the interaction (the shared occurrence read and preference lock, and the cursor shared by both channels), and whichever lands second reconciles it in the same PR (convention in the #434 spec).
- **Route, table and response names:** fixed by this spec, following existing Bank conventions, although #433 allows choosing them at implementation time (the issue asks for tickets that can be worked independently on shared contracts).
- **Setting identity:** the personal owner, the kind and one stable source id (the debt account for `debt`; the provider bill for recurring `provider_bill` and one-off `bill`), never a name or due date (#433 requires a stable bill identity).
- **Occurrence read window:** each owner's Calendar read covers the largest lead window in effect for that owner, and each occurrence is then filtered by its own effective window, both in eligibility and in the claim recheck; the existing Calendar range and occurrence caps and the sweep limits do not change (assumption: smallest change that honours windows up to 90 days).
- **Changes and the sweep cursor:** a bill-setting change makes a later call read the owner again, even the same day, and a sweep already running must not overwrite that reset when it marks the owner (existing convention for owner preference writes).
- **Delivery identity and schema:** the delivery identity and unique key stay as they are, claims stay serialized by the preference row lock, and the delivery row's `lead_days` records the effective window (existing convention; #433 forbids a second reminder per occurrence).
- **Settings while reminders are off:** bill settings can be read and changed while the owner-wide preference is disabled or missing, without creating or enabling it; the UI shows that reminders are off (#433 master switch and UI test list).
- **Rows of deleted or ineligible bills:** settings for archived, hidden or deleted bills are inert and need no cleanup mechanism (assumption: smallest scope).
- **UI placement and access rules:** settled in the spec parts, following the existing Bank UI and bill route conventions (assumption: smallest scope, no new navigation unless those conventions require it).
- **Cache policy:** reads are `user-scoped`, writes are `never` and clear the owner's `/bank` prefix, with no Navi warm-up (#433 and existing convention).
- **Documentation checks:** links resolve, the hub fields and Fold map coverage follow `docs/agents/specs.md`, and any documentation check CI runs passes (assumption: smallest scope).
- **Owning agent and new top-level folder:** `architect` writes the spec; no new top-level folder is introduced.

## Follow-ups

- The Conventions section of `docs/agents/specs.md` still asks for a `README.md` per feature, while the pipeline tooling accepts `specs.md`; this keeps producing issues that name the wrong hub file.
- A wide per-bill window makes the sweep read up to 92 days, so an owner with many bills is more likely to hit the Calendar's 1000-occurrence cap and get no reminders that day.
