# Spec: in-app notification center delivery of bill reminders

- **Status:** Ready
- **Origin:** #434
- **Folded by:** #452

A second, opt-in delivery channel for Bank bill reminders: a personal in-app inbox beside the
existing email. Bank module only.

## Goal

A personal user who opts in finds a short reminder inside Ward before an unpaid bill is due, even
when email is disabled or failing. This spec is the one source of truth for the implementation
issues.

## Product decision

- The inbox is specific to Bank bill reminders. It is not a notification platform.
- Email and in-app are independent opt-ins, and the in-app one starts disabled for everybody.
- Eligibility, the lead window, the one-reminder-per-occurrence identity, the personal-owner-only
  rule and the external sweep stay as they are.
- Nothing about email changes: preference, content, retries, delivery rows and history.

## Scope

In scope: the in-app preference, its delivery state, a bounded owner-scoped list, marking an item
read, the preference control and the inbox page.

Out of scope: SMS, push and device registration; organization or member recipients
([#432](https://github.com/darthjee/ward/issues/432)); per-bill choices and custom lead windows
([#433](https://github.com/darthjee/ward/issues/433)); email changes; user-created notifications; delete, clear, mark-unread
and mark-all operations; an unread counter or badge; automatic payment; a new module, worker,
timer, queue, provider or dependency; new settings; changes to eligibility or to the sweep limits.

## Ownership and boundaries

| Area | Owner |
| --- | --- |
| Preference column, notification table, sweep, inbox routes | `backend` (Bank, lazy) |
| Preference control, inbox page, header link | `frontend` |
| Proxy rules, Navi | unchanged |
| Auth and Mail code | unchanged; in-app delivery calls neither |

There is no SQL join or physical foreign key to another module.

## Changed statements elsewhere

The in-app channel deliberately changes two statements that describe the sweep today. Both come
from [delivery.md](delivery.md), and the implementation that makes the change updates every place
that states them:

- "With email disabled the sweep reads and writes nothing" now holds for the **email channel**
  only.
- "The sweep invalidates no cache" no longer holds: a sweep that creates items clears `/bank`.

They appear in [Bank → Reminders](../../modules/bank/bills.md#reminders),
[deployment](../../deployment.md#bill-reminder-scheduler),
[Routes — Bank](../../backend/routes/bank.md#bill-reminders) and, while it exists, the
[in-process worker spec](../provider-internal-scheduled-worker-for-the-reminder-sweep/specs.md).
That worker calls the same sweep, so it serves both channels with no change of its own. Whichever
of the two features lands second reconciles that spec or the permanent docs in the same PR.

## Parts

- [product.md](product.md): channel behaviour, item content and edge cases.
- [model.md](model.md): preference column, notification table, identity, retention, migration.
- [delivery.md](delivery.md): the sweep with two channels, races, retries, limits and counts.
- [api.md](api.md): routes, response shapes, pagination, authorization, cache and privacy.
- [frontend.md](frontend.md): preference control, inbox page and navigation.

## Fold map

| Part / section | Destination |
| --- | --- |
| hub: Goal | `drop` (delivery framing) |
| hub: Product decision, Scope | `docs/agents/modules/bank/bills.md` (also replace the "Out of scope" and "Deferred" text that excludes an inbox) |
| hub: Ownership and boundaries | `drop` (delivery notes) |
| hub: Changed statements elsewhere | `docs/agents/modules/bank/bills.md` and `docs/agents/deployment.md` and `docs/agents/backend/routes/bank.md` |
| hub: Reference, Required tests | `drop` (delivery notes) |
| `product.md` | `docs/agents/modules/bank/bills.md` and `docs/agents/modules/bank/bills/calendar.md` (in-app eligibility) |
| `model.md` | `docs/agents/modules/bank/bills.md` |
| `delivery.md` | `docs/agents/modules/bank/bills.md` and `docs/agents/modules/mail.md` (mail disabled no longer stops the sweep) |
| `api.md` | `docs/agents/backend/routes/bank.md` and `docs/agents/architecture/caching.md` (sweep invalidation) |
| `frontend.md` | `docs/agents/modules/auth.md` (My Account control) and `docs/agents/modules/bank/ui.md` (inbox page) |

## Reference

- [Issue #434](https://github.com/darthjee/ward/issues/434)
- [Generation issue #450](https://github.com/darthjee/ward/issues/450)
- [Fold issue #452](https://github.com/darthjee/ward/issues/452)
- [Bank: bill reminders](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/bills.md#reminders)
- [Mail: bill-reminder delivery](https://github.com/darthjee/ward/blob/main/docs/agents/modules/mail.md#bill-reminder-delivery)

## Required tests

Each part ends with its own list. No part is done without them.
