# Sweep and delivery

The trigger, the sweep response and its limits do not change. A bill setting only decides whether
an occurrence is eligible for **email**, and with which window.

## Effective setting

For an occurrence, look the setting up by kind and source id: the source account for `debt`, the
source bill for `provider_bill` and `bill`.

- `enabled: false` excludes the occurrence.
- The effective window is the setting's `lead_days`, or the preference's when unset.
- Eligible means `today <= nominal_date <= today + effective window`, together with every existing
  rule.

## Per owner

1. Owner selection is unchanged: only enabled preferences, not yet swept today.
2. Load that owner's settings in one query. No per-occurrence lookups before the claim, and never
   all owners' settings at once.
3. Read the Calendar **once**, covering the largest window in effect for the owner: the greater of
   the preference's `lead_days` and the custom windows of the enabled settings, plus the existing
   weekend shift.
4. Filter each occurrence by its own effective setting.

A window of `90` days reads at most 92 days, inside the Calendar's range cap. The Calendar's
occurrence cap and the 100 owners, 500 attempts and 60 seconds limits do not change. An owner with
very many bills and a wide window can reach the occurrence cap; that is handled as any owner error
today and is accepted.

## Claim

The claim transaction keeps locking the preference row first. **After** taking the lock it reads
the bill's setting and rechecks `enabled` and the effective window. The delivery row is then
looked up by identity as today, and a new row records the effective window as `lead_days`.

Claims stay serialized by that lock. This matters because the unique key includes `lead_days`: the
identity lookup, not the key, is what prevents a second reminder when a window changed. Skips use
no attempt budget. Retries, leases and states do not change.

## Changing a setting

A PATCH, after resolving ownership, runs one transaction:

1. Lock the owner's preference row, when there is one.
2. Write the setting. A concurrent first write is an update, not an error.
3. When there is a preference row, increment `bill_settings_version` and clear `last_swept_at`.

So a later sweep call reads the owner again, even the same day. A change committed before the
claim takes the lock is honoured; one committed after it cannot recall that send.

## Marking an owner

The owner is marked swept only if `enabled`, `lead_days` and `bill_settings_version` are still as
read. A running sweep therefore never overwrites the reset made by a setting change.

## Coexistence with other features

- **In-app channel** ([#434](https://github.com/darthjee/ward/issues/434)): it keeps using the
  owner's `lead_days` and ignores bill settings, opt-out included. The occurrence read is shared,
  so it must cover the widest window of the channels being served, and each channel filters and
  rechecks with its own rule. Custom windows widen the read only when email is served. Both
  channels keep the preference row lock and one sweep cursor: a setting change resets it for both
  (the in-app identity prevents duplicates), and marking also requires `in_app_enabled` unchanged.
  A failed occurrence load still affects both channels.
- **In-process worker** ([#435](https://github.com/darthjee/ward/issues/435)): it calls the same
  sweep and needs no change.

Whichever feature lands second reconciles the other's spec or the permanent docs in the same PR.

## Reference

- [Sweep service](https://github.com/darthjee/ward/blob/main/backend/src/bank/reminders/reminder-sweep.service.ts)
- [Delivery claim](https://github.com/darthjee/ward/blob/main/backend/src/bank/reminders/reminder-delivery-claim.service.ts)
- [Eligibility](https://github.com/darthjee/ward/blob/main/backend/src/bank/reminders/reminder-eligibility.ts)

## Required tests

- With no settings, the sweep sends exactly what it sends today.
- A disabled preference sends nothing whatever the settings say.
- Debt, recurring and one-off settings reach the right occurrence; sibling bills of one provider
  stay independent; credit cards stay excluded.
- Windows shorter and longer than the preference's, including `1` and `90`.
- A changed window never sends twice, across retries and concurrent sweeps (MySQL integration
  coverage for the concurrent case).
- An opt-out committed before the claim stops the send.
- A setting change clears the cursor, and a sweep already running does not mark the owner.
