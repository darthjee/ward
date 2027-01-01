# Delivery and sweep

The trigger stays the existing sweep (`POST /bank/reminders/sweep.json`, and the opt-in in-process
worker). No new trigger.

## Which owners

- A call takes up to **100** preferences, not yet swept today, that have a channel **to serve**:
  `in_app_enabled`, or `enabled` while email is enabled. Order is unchanged.
- With email disabled the email channel reads and writes no delivery row, and email-only owners are
  not selected or marked. If no preference has the in-app channel, nothing is written.
- If email is enabled later the same day, an owner already swept for in-app gets email from the
  next day. Accepted.

## Per owner

1. Load the eligible occurrences once and use them for both channels.
2. **In-app pass first**, over all of them, so a slow or failing mail transport cannot hold it back.
3. **Email pass**, exactly as today.

Each in-app delivery is one short transaction: lock the preference row (the same lock the email
claim takes), recheck `in_app_enabled` and the lead window, look up the identity and insert. A
found row, or a duplicate-key error from a concurrent sweep, is a skip and not a failure.

## Failure isolation and retries

- An in-app failure is caught per occurrence, counted and logged with a fixed code. The pass goes
  on, and the email pass runs.
- A failed insert leaves no row, so a later sweep tries again while the occurrence stays eligible.
  There is no attempt cap or stored error. As with email, the owner is still marked swept, so the
  retry is normally on a later UTC day; an occurrence due today may be missed.
- An email failure keeps today's behaviour and cannot undo an item already committed.
- A failure loading the occurrences affects both channels, as it does the single one today.
- Email keeps its accepted duplicate after a crash between send and state update. In-app has no
  such window: the insert is the delivery.

## Preference races

- Disabled before the transaction takes the lock: no item.
- Disabled after the commit: the item stays. It cannot be recalled.
- Enabled during a sweep: served by a later call.
- The owner is marked swept only if `enabled`, `in_app_enabled` and `lead_days` are still as read.

## Limits

No existing limit is raised.

- 100 owners and 60 seconds per call are shared. No new delivery starts after 60 seconds.
- The **500** email attempts per call stay for email alone. In-app has its own cap of 500 per call,
  counting created and failed items, not skips. It can never use up email's budget.
- A channel that reached its cap stops; the other goes on. The call ends early once no served
  channel has budget left.
- An owner is marked swept only when every channel it has to serve finished. A cut-off owner is
  handled again later, and the identity prevents duplicates.
- `has_more` is true while a preference with a channel to serve remains unswept today.

## Response

`{ "processed", "sent", "failed", "skipped_mail_disabled", "has_more", "in_app_created",
"in_app_failed" }`

The two new fields are additive counts. `processed` still counts owners marked swept, `sent` and
`failed` are email only, and `skipped_mail_disabled` means the email channel was skipped.

## Logging

User ids, notification ids and fixed codes only. Never item content, labels, amounts, recipient
data or the sweep secret.

## Reference

- [Sweep service](https://github.com/darthjee/ward/blob/main/backend/src/bank/reminders/reminder-sweep.service.ts)
- [Delivery claim](https://github.com/darthjee/ward/blob/main/backend/src/bank/reminders/reminder-delivery-claim.service.ts)

## Required tests

- Email disabled: in-app users are served, no delivery row is read or written.
- Email rejected, thrown or without a recipient still creates the item; a failing insert still sends
  the email and leaves email state as it would be without the in-app channel.
- Sequential and concurrent sweeps create one item per identity (MySQL integration coverage for the
  concurrent case).
- Disable and enable around the lock, and a preference change during an owner, per the races above.
- A failed insert is retried by a later sweep.
- Each cap stops only its channel, cut-off owners stay unmarked, and skips use no budget.
- Response counts, and logs without content.
