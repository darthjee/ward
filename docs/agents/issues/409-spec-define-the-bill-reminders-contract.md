# Spec: define the bill-reminders contract

## Context

Part of [Epic #99: Bill reminders / notifications](https://github.com/darthjee/ward/issues/99). Write the permanent design spec before implementation, then keep it synchronized with the backend, frontend and fold sub-issues.

The pipeline spec is [`docs/agents/specs/bill-reminders/README.md`](https://github.com/darthjee/ward/blob/main/docs/agents/specs/bill-reminders/README.md), split into model, delivery, API/UI, security/operations and testing parts.

Ward derives debt/provider-bill occurrences per request and already owns an always-on `MailService`, but there is no opt-in, delivery state, scheduling contract or exact due-date eligibility rule. Backend and frontend implementations could otherwise choose incompatible defaults or send duplicate email.

## What needs to be done

### Chosen solution

Use **specs first**. The contract is:

- Personal, explicit opt-in only; default disabled.
- One lead window of `3`, `7` or `14` days; default `3`.
- One reminder per occurrence identity using nominal due date.
- Personal users only; organization bills and organization members have no reminder recipients.
- One database delivery row reserves and records delivery.
- A protected external scheduler calls one bounded, idempotent sweep once per UTC day.
- Existing Bank Calendar/occurrence logic remains the source of eligible occurrences.
- Existing `MailService` remains the only mail sender.

### Scope boundaries

**In scope**

- Personal preference model and strict API.
- Eligibility for debt, recurring provider-bill and one-off occurrences.
- Nominal due-date and lead-window behavior.
- Delivery state, rerun safety and retry policy.
- Protected sweep trigger and operational limits.
- Mail template variables and disabled/error behavior.
- Personal and organization frontend behavior.
- Ownership, privacy, cache and 512 MB constraints.
- Migration/backfill, testing and fold map.

**Out of scope**

- Production code or migrations.
- Frontend/backend implementation.
- SMS or push notifications.
- Notification center or reminder inbox.
- Automatic bill payment.
- Organization-member recipient selection.
- Per-bill lead choices or separate reminder toggles.
- Cross-owner Calendar/reminders.
- Card statement reminders (#91).
- Reminders for paid, skipped or archived occurrences.
- A lazy event/listener correctness mechanism.

### Alternatives considered

- **Automatic opt-in** — rejected: no consent policy or recipient state exists for this feature.
- **Organization-member emails** — rejected for MVP: no accepted recipient/authority policy and risk of leaking financial data.
- **Per-bill toggles** — rejected: one owner preference is smaller, clearer and sufficient for the first delivery feature.
- **In-process timer/cron** — rejected as correctness mechanism: process restart, sleep and multi-instance reruns can lose or duplicate work.
- **Cross-module Bill events** — rejected: occurrences are derived and lazy listeners can miss events.
- **External push/SMS** — rejected: separate service/device contract and outside Epic #99's email example.
- **No delivery state, fire-and-forget Mail calls** — rejected: repeated sweeps and retries cannot be proven safe.
- **Catch-up for every missed day** — rejected: only the lead window remains actionable; overdue occurrences are not retroactively emailed.

### Data model

- Bank-owned preference table: logical personal `user_id`, `enabled`, `lead_days`, timestamps.
- Missing preference means disabled, lead `3`, and no row is required.
- Unique `user_id` prevents duplicate preferences.
- Bank-owned delivery table: logical owner/source identity, nominal date, lead snapshot, status, lease, attempts and safe error code.
- Unique delivery key: `(user_id, kind, source_account_id, source_bill_id, nominal_date, lead_days)`.
- No physical FK to Auth or ProviderBill and no owner field on ProviderBill/occurrence rows.
- No migration backfill: existing occurrences are not silently emailed.

### Eligibility

- Source owner must be the personal user, never organization.
- Source account/provider active and recurring bill `show_in_calendar: true` where applicable.
- Debt, recurring ProviderBill and one-off Bill status must be open/overdue, not paid or skipped.
- Use nominal due date: `nominal_date - lead_days <= UTC today <= nominal_date`.
- Weekend-effective shifts do not alter eligibility or delivery identity.
- Archived/hidden sources and one-off out-of-range/missing occurrences are excluded.
- A missed lead window is not caught up retroactively.

### Delivery and trigger

- One external scheduler invokes the protected `POST <base>/reminders/sweep.json` once per UTC day.
- Wrong/missing secret returns without sweep work.
- Sweep is bounded to 100 preferences and 500 delivery attempts per invocation.
- Sweep uses Bank Calendar/occurrence services and direct Auth recipient resolution; no cross-module table join.
- Delivery claims a unique row before send. `sent` is terminal; `failed` retries up to 3 attempts; stale `sending` leases reclaim after 30 minutes.
- Mail disabled creates no delivery attempt and no terminal failure.
- Rejected/thrown Mail delivery gets a fixed safe error code and bounded retry.
- Exactly-once across crash after transport but before delivery-state update is externally impossible with SMTP/Pidgey; normal reruns produce no duplicate terminal sent send.

### API and UI

- Personal `GET <base>/reminders.json` and `PATCH <base>/reminders.json`.
- GET returns `{ enabled, lead_days }`.
- PATCH accepts optional `enabled` and `lead_days`; extra fields are `400`; lead values are only `3`, `7`, `14`.
- Organization context answers uniform 404 and exposes no preference/recipient data.
- Account-settings UI shows opt-in and lead-window controls only in personal context.
- UI explains that paid, skipped and archived occurrences are not emailed.
- UI follows existing loading/error/context behavior and React escaping.

### Backward compatibility

- Existing Bill keys, Calendar shapes, occurrence rules and payment behavior do not change.
- Existing Auth account and organization behavior does not change.
- Existing Mail configuration and send semantics remain authoritative.
- Reminder routes are additive and disabled by default.
- No migration sends backfill email.
- Existing cache and Navi behavior gain no unrelated warm entry.

### Ownership and security

- Owning feature: **Bank** for preference/delivery data and eligibility.
- Auth supplies the personal recipient email through direct DI/exported contact service, not a Bank-to-Auth SQL join.
- Mail supplies delivery through `MailService` direct DI.
- No new module, lazy event listener or cross-module table ownership is introduced.
- Personal owner only; organization users have no reminder recipients.
- Recipient email, bill notes, account numbers, tax IDs and owner/credentials never enter logs or API/sweep responses.
- Foreign/missing organization paths keep existing uniform 404/403 behavior.

### Performance and memory

- 512 MB remains a hard constraint.
- Bounded preference/occurrence/attempt paging; no full occurrence graph or recipient list.
- Existing 366-day/1000-occurrence Calendar bounds inform, but do not replace lead-window SQL.
- No in-process queue, timer, worker dependency or significant idle memory.
- Mail timeout/retries remain bounded by existing Mail configuration.

### Caching

- GET preference is `user-scoped`.
- PATCH preference is `never` and invalidates the personal owner cache prefix.
- Sweep is `never`, non-public and not Navi-warmable.
- No public route or cache warm entry is added.

### Testing strategy

- Unit tests for defaults, lead validation, nominal eligibility and delivery identities.
- MySQL integration tests for unique keys, concurrent claims, lease expiry and migration no-backfill.
- E2E tests for personal/organization routes, secret protection, owner isolation and Mail outcomes.
- Frontend Jasmine tests for preference loading/save/error/context and no organization control.
- Mail template tests for variables, disabled skip and fixed safe failure.
- Run backend/frontend commands through `docker-compose` only.

### Sequencing

1. #409 merges this spec and moves its pipeline Status to `Ready`.
2. #410 implements backend preference, delivery and protected sweep.
3. #411 implements frontend settings after #410.
4. #412 folds lasting decisions into permanent docs and removes the spec folder.

### Responsible agent

**architect**, with **backend**, **frontend**, **data-access**, **security** and **infra** review.

## Acceptance criteria

- [ ] The hub and parts are indexed in `docs/agents/specs.md` with Status `Drafting` while enhancement is open.
- [ ] Every part has a GitHub Reference section and Required tests section.
- [ ] Data model, eligibility, API/UI, trigger, retry, security and no-backfill behavior are explicit.
- [ ] Personal-only scope and organization exclusion are explicit.
- [ ] Existing Bill, Calendar, Auth and Mail contracts remain backward compatible.
- [ ] #410 and #411 can implement from one contract without choosing independent defaults.
- [ ] #412 has a complete Fold map and permanent destinations.
