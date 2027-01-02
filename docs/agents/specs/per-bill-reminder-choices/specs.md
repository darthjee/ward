# Spec: per-bill reminder choices and custom lead windows

- **Status:** Ready
- **Origin:** #433
- **Folded by:** #446

A personal user can turn email reminders off for one bill, or give it its own lead window. Bank
module only.

## Goal

Let a personal user opt individual eligible bills out of reminder emails and choose a custom lead
window for a bill, without changing the owner-wide preference contract or sending more than one
reminder for an occurrence. This spec is the one source of truth for the implementation issues.

## Product decision

1. **Bill settings refine the owner preference, they do not replace it.** A bill with no setting
   inherits the owner's `enabled` and `lead_days`, exactly as today. Nothing is backfilled.
2. **The owner preference is the master switch** of email reminders. A bill is reminded only when
   the owner-wide preference is enabled and the bill is not opted out. Turning the owner-wide
   setting off pauses everything; turning it on restores each bill's previous choice.
3. **A bill can be opted out on its own.** An explicit `enabled: false` excludes it, and the user
   can restore it. A bill setting never enables reminders for an owner who has not opted in.
4. **A custom lead window is per bill**: an integer from `1` to `90` days, inclusive. Unset means
   the owner's current window. The owner-wide endpoint still accepts only `3`, `7` and `14`.
5. **Supported bills** are the reminder-eligible Calendar kinds: a debt (its debt account), a
   recurring provider bill and a one-off bill. A setting covers that bill or series across its
   occurrences, and never the provider's other bills. Credit-card statements stay excluded.
6. **Eligibility does not otherwise change**: the nominal-date window, the paid, skipped, archived
   and hidden exclusions, no catch-up and the sweep bounds stay. A changed window can make an
   upcoming occurrence eligible later only if it was not already attempted. An occurrence is
   never reminded twice.

The owner-wide preference stays `{ enabled, lead_days }`, disabled with `3` days by default.
Calendar remains the only source of occurrences and `MailService` the only sender.

## Scope

In scope: the per-bill setting and its migration, the authenticated personal routes, the sweep
integration, the Bank UI controls, tests and durable documentation.

Out of scope:

- changing the owner-wide preference API, shape, defaults, allowed values, UI or cache behaviour;
- organization bills and organization-member reminders
  ([#432](https://github.com/darthjee/ward/issues/432));
- SMS, push and the notification center ([#434](https://github.com/darthjee/ward/issues/434)):
  bill settings apply to **email only**;
- replacing the scheduler ([#435](https://github.com/darthjee/ward/issues/435));
- credit-card statement reminders and cross-owner sharing;
- delivery history, or another user's settings, in any response;
- reminders for occurrences Calendar does not consider eligible;
- a new module, worker, dependency, navigation entry or configuration setting.

## Edge cases

- With the owner-wide preference disabled, no bill setting sends anything. Settings can still be
  read and changed, and saving one neither creates nor enables the preference.
- Restoring a bill to inherited behaviour never touches the owner-wide preference.
- A shorter or longer window never resends an occurrence that has delivery state. A past nominal
  date is not caught up.
- A hidden, archived or deleted bill receives nothing. Its setting row is inert and needs no
  cleanup. Delivery rows are never deleted or rewritten to make an occurrence eligible again.
- Recurring provider bills are independent even when they share a provider and a due date.
- A one-off bill keeps its setting when its due date or provider changes. Delivery uniqueness
  still uses the Calendar occurrence identity.
- A change racing with a sweep is rechecked before a delivery is claimed. A send already in
  progress cannot be recalled.

## Parts

- [model.md](model.md): setting identity, table, preference version column and migration.
- [api.md](api.md): routes, response, validation, ownership, privacy and cache.
- [delivery.md](delivery.md): the sweep, claim, races, cursor, limits and coexistence.
- [ui.md](ui.md): where the controls live and how they behave.

## Implementation sequencing

The implementation issues are created after this spec, in this order. Each one includes its own
tests.

| Order | Area | Delivers | Parts |
| --- | --- | --- | --- |
| 1 | `backend` | Migration, entity and sweep integration. With no rows, behaviour is unchanged | [model.md](model.md), [delivery.md](delivery.md) |
| 2 | `backend` | Bill setting service and routes, including the sweep cursor reset | [api.md](api.md), [delivery.md](delivery.md#changing-a-setting) |
| 3 | `frontend` | Client calls and the controls on the bill edit and debt detail pages | [ui.md](ui.md), [api.md](api.md) |

- The settings must not be writable before the sweep honours them, hence 1 before 2.
- Issue 3 relies only on the contract in [api.md](api.md).
- Issue 2 adds endpoints, so it needs a security review. No proxy or Navi change is expected.
- Permanent docs are written by the fold, [#446](https://github.com/darthjee/ward/issues/446),
  which is the last issue of the feature. An implementation that changes a decision updates this
  spec in the same PR.

## Fold map

| Part / section | Destination |
| --- | --- |
| hub: Goal | `drop` (delivery framing) |
| hub: Product decision, Scope, Edge cases | `docs/agents/modules/bank/bills.md` (also replace the "Out of scope" and "Deferred" text that excludes per-bill choices) |
| hub: Implementation sequencing | `drop` (delivery notes) |
| hub: Reference, Required tests | `drop` (delivery notes) |
| `model.md` | `docs/agents/modules/bank/bills.md` |
| `api.md` | `docs/agents/backend/routes/bank.md` and `docs/agents/architecture/caching.md` |
| `delivery.md` | `docs/agents/modules/bank/bills.md` and `docs/agents/modules/bank/bills/calendar.md` (reminder eligibility) |
| `ui.md` | `docs/agents/modules/bank/ui.md` (debt detail) and `docs/agents/modules/bank/ui/providers-and-bills.md` (edit bill) |

## Reference

- [Epic #433](https://github.com/darthjee/ward/issues/433)
- [Generation issue #447](https://github.com/darthjee/ward/issues/447)
- [Fold issue #446](https://github.com/darthjee/ward/issues/446)
- [Bank: bill reminders](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/bills.md#reminders)
- [Calendar: reminder eligibility](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/bills/calendar.md#reminder-eligibility)

## Required tests

Each part ends with its own list. No part is done without them.
