# Lifecycle

## States

| Status | Sweep | Allowed actions |
| --- | --- | --- |
| `active` | Generates due occurrences | edit, pause, stop, skip, unskip, delete |
| `paused` | Ignored | edit, resume, stop, skip, unskip, delete |
| `stopped` | Ignored, terminal (the archived state) | delete |

- Create makes an `active` schedule.
- Pausing a paused schedule, resuming an active one and stopping a stopped one succeed and change
  nothing (in particular, `eligible_from` does not move). Any other action on a `stopped`
  schedule is `409 SCHEDULE_STOPPED`.
- Passing `ends_on` changes no status; there is just no next occurrence.

## Edits

- An edit changes only occurrences not yet recorded. Generated pairs and occurrence rows are
  never rewritten or re-created.
- `frequency` and `status` are not editable by PATCH.
- An edit, a resume or an unskip clears `last_swept_on`, so a later sweep of the same day sees
  the change.

## Skip

- Skip records one nominal occurrence as `skipped`; it is never generated.
- The date must be a nominal occurrence of the schedule, on or after the floor, not after
  `ends_on`, with an effective date on or after `today - 3`, and not more than 366 days ahead.
- Skipping a period that holds a `failed` row turns that row into `skipped`.
- A period holding any other row cannot be skipped (`409 OCCURRENCE_ALREADY_RECORDED`).
  Skipping the same already skipped date succeeds and changes nothing.
- **Unskip** deletes the `skipped` row, only while its nominal date is today or later, so it never
  causes a late pair.

## Delete

- Delete removes the schedule and its occurrence rows. Generated pairs stay as ordinary linked
  transfers and lose the schedule marker.
- A new schedule with the same fields is a new identity. Its floor is its creation date, so it
  repeats nothing earlier; a user who recreates a schedule on the due date may get a second pair,
  which the create form does not try to detect.

## Account changes

Evaluated by the sweep under the account locks:

| Condition when due | Result |
| --- | --- |
| Source or destination archived | `suppressed`, `account_archived` |
| An account missing, of another owner, not `regular` / `debt` / `investment`, or both the same | `suppressed`, `account_unavailable` |
| Either account's currency differs from the schedule's `currency` | `suppressed`, `currency_mismatch` |

- The schedule stays `active`. Once the account is usable again, the following periods are
  generated.
- Archiving an account changes no schedule row. An archive and unarchive with no sweep in between
  has no effect.
- Re-saving the amount (PATCH) refreshes `currency`.
- Deleting an account (only possible with no transactions) deletes the schedules that use it as
  source or destination.
- Moving an account between owners
  ([#93](https://github.com/darthjee/ward/issues/93)) must block the move while a schedule uses
  the account, or stop and detach those schedules. Until then the owner check above is the guard.

## Generated pairs

A generated pair is an ordinary manual transfer. Nothing in it depends on the schedule afterwards.

- Not `payment_generated`, uncategorised, and on no statement until ticked.
- Mirrored amount, independent date and description, delete-both (`admin`), pair lock over
  reconciliation, link and unlink all apply unchanged. The sweep never edits or deletes a pair.
- Deleting or unlinking it never causes regeneration.
- A transfer into a debt does not pay or close a bill occurrence.
- **Investment classification:** the pair gets whatever the shared transfer writer assigns. Under
  the
  [investment valuation history spec](https://github.com/darthjee/ward/blob/main/docs/agents/specs/investment-valuation-history/model.md#write-paths)
  that is `application` on an investment destination and `withdrawal` on an investment source.
  The classification belongs in that one writer, so neither feature depends on the order in which
  they are implemented.

## Reference

- [Bank: transfer operations](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/transfers/operations.md)
- [Bank: transfer cross-cutting rules](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/transfers/cross-cutting.md)
- [Epic #228](https://github.com/darthjee/ward/issues/228)

## Required tests

See [Lifecycle and generated pairs](testing.md#lifecycle-and-generated-pairs).
