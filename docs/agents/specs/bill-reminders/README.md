# Spec: bill reminders

- **Status:** Ready
- **Origin:** #99
- **Folded by:** #412

Email a personal user once before an unpaid bill is due. Bank module, sending through Mail.

## Goal

Give the backend (#410) and the frontend (#411) one contract, so neither chooses its own opt-in,
recipient, date, schedule or delivery policy.

## Scope

In scope: the personal preference and its API, eligibility of debt, recurring provider-bill and
one-off occurrences, delivery state and retries, the protected sweep, the mail template, the My
Account UI, ownership, caching, limits and migration.

Out of scope: SMS and push, a notification center or inbox, delivery history in the API or UI,
automatic payment, organization recipients, per-bill choices or custom lead windows, cross-owner
reminders, card statement reminders (#91), catch-up or backfill, and any event or listener that
reminders depend on for correctness.

## Decision summary

- Explicit, personal opt-in. Disabled by default.
- One lead window per user: `3`, `7` or `14` days. Default `3`.
- One reminder per occurrence, judged on its **nominal** due date.
- Organizations and their members get no reminders.
- One delivery row reserves and records each send.
- An external scheduler calls a protected, bounded sweep once per UTC day.
- The existing Calendar logic is the only source of occurrences.
- The existing `MailService` is the only sender.
- Bank owns both tables. Auth supplies the recipient email through an exported service.
- Existing Bill, Calendar, Auth and Mail contracts stay backward compatible.

## Parts

- [model.md](model.md): tables, eligibility and migration (#410).
- [delivery.md](delivery.md): sweep, claim, retries, mail template and outcomes (#410).
- [api-ui.md](api-ui.md): preference API (#410, #411) and the My Account UI (#411).
- [security-operations.md](security-operations.md): ownership, privacy, caching, limits, secret
  and scheduler (#410).
- [testing.md](testing.md): test matrix and acceptance criteria (#410, #411).

## Fold map

| Part / section | Destination |
| --- | --- |
| hub: Goal, Scope, Decision summary | `docs/agents/modules/bank/bills.md` |
| hub: Future epics | `drop` (epics are created at fold time) |
| hub: Reference, Required tests | `drop` |
| `model.md`: Preference model, Delivery model | `docs/agents/modules/bank/bills.md` and `docs/agents/modules/bank/bills/payments.md` |
| `model.md`: Eligibility, Migration | `docs/agents/modules/bank/bills/calendar.md` |
| `model.md`: Reference, Required tests | `drop` |
| `delivery.md`: Sweep and trigger | `docs/agents/modules/bank/bills.md` and `docs/agents/deployment.md` |
| `delivery.md`: Mail template and delivery outcomes | `docs/agents/modules/mail.md` |
| `delivery.md`: Reference, Required tests | `drop` |
| `api-ui.md`: API contract | `docs/agents/backend/routes/bank.md` |
| `api-ui.md`: UI contract | `docs/agents/modules/auth.md` (the setting lives on My Account) |
| `api-ui.md`: Reference, Required tests | `drop` |
| `security-operations.md`: Ownership and security | `docs/agents/modules/bank/bills.md` and `docs/agents/modules/auth/organizations.md` |
| `security-operations.md`: Trigger and deployment | `docs/agents/deployment.md` and `docs/agents/environment-variables.md` |
| `security-operations.md`: Reference, Required tests | `drop` |
| `testing.md` | `drop` (delivery notes) |

## Future epics

- **Organization-member reminder recipients and member opt-in.** Organization scope, authority,
  recipient selection and opt-out. Must not expose one member's data to another without a role
  rule. From this hub and [security-operations.md](security-operations.md).
- **Per-bill reminder choices and custom lead windows.** Must not change the owner-wide
  preference contract of [model.md](model.md).
- **Push, SMS or notification-center delivery.** Its own channel, device and provider contract,
  separate from email.
- **Provider-internal scheduled worker.** Only if Ward leaves Render or gains permanent scheduler
  infrastructure. Must keep the delivery state and idempotency of [delivery.md](delivery.md).

## Reference

- [Epic #99](https://github.com/darthjee/ward/issues/99)
- [Issue #409](https://github.com/darthjee/ward/issues/409), [#410](https://github.com/darthjee/ward/issues/410), [#411](https://github.com/darthjee/ward/issues/411), [#412](https://github.com/darthjee/ward/issues/412)
- [Bank: Bills](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/bills.md)

## Required tests

See [testing.md](testing.md).
