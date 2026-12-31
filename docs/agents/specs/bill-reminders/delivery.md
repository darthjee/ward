# Bill reminders: delivery

Part of [the bill-reminders spec](README.md).

## Sweep and trigger

`POST /bank/reminders/sweep.json`, protected by a shared secret (see
[security-operations.md](security-operations.md#trigger-and-deployment)). It is not owner-scoped
and has no `/orgs/:orgId` form. The secret is checked before the lazy `BankModule` is loaded. The
body is ignored.

An external scheduler starts it once per UTC day and may repeat it after an HTTP failure. Ward
runs no timer, cron or queue of its own, and no event or listener.

One invocation:

1. If email is disabled (`MAIL_CONFIG.enabled` is false), returns at once: no preference read, no
   delivery row, `skipped_mail_disabled: true`, `has_more: false`.
2. Loads up to **100** enabled preferences not yet swept today (`last_swept_at` null or before
   today 00:00 UTC), ordered by `last_swept_at` (nulls first), then `id`, in bounded pages.
3. Handles them one at a time, sending sequentially, keeping only one owner's occurrences in memory.
4. Sets `last_swept_at` once all of an owner's eligible occurrences have been handled, whether the
   sends succeeded or not. An owner cut off by a limit is left unmarked.
5. Stops starting new attempts after **500** attempts or **60 seconds**, whichever comes first.

An error while handling one owner (for example the Calendar's 1000-occurrence cap) is logged,
marks that owner as swept and does not stop the sweep.

Response `200`:

```json
{ "processed": 0, "sent": 0, "failed": 0, "skipped_mail_disabled": false, "has_more": false }
```

`processed` counts owners marked as swept, `sent` and `failed` count attempts, and `has_more` is
true while enabled preferences remain unswept today. The scheduler calls again while `has_more` is
true, with a fixed upper bound of calls per run.

### Claiming

Each send is claimed in a short transaction, committed **before** the send:

1. Lock the owner's preference row (`SELECT ... FOR UPDATE`) and check it is still enabled and its
   lead window still covers the occurrence.
2. Look the delivery row up by occurrence identity (any `lead_days`).
3. Insert or update it as `sending`, or skip.

| Existing row | Action |
|---|---|
| none | Insert, `attempt_count = 1` |
| `sent` | Skip, terminal |
| `failed`, `attempt_count < 3`, `failed_at` before today (UTC) | Claim again, `attempt_count + 1` |
| `failed`, otherwise | Skip |
| `sending`, started less than 30 minutes ago | Skip, active lease |
| `sending`, older, `attempt_count < 3` | Reclaim, `attempt_count + 1` |
| `sending`, older, `attempt_count >= 3` | Set `failed` with `lease_expired`, skip |

A duplicate-key error on insert means another sweep won: skip. The final update to `sent` or
`failed` only applies while the row is still `sending` with the same `attempt_count`. The database
is the only guard; no in-memory lock or set.

So a failed send is retried on a later day, at most 3 attempts in all, while the occurrence stays
eligible. An owner is swept once per day, so a stale lease is reclaimed at the next day's sweep.

A crash after the mail left but before the row was updated can produce a second email after the
lease expires. SMTP and Pidgey cannot give exactly-once delivery; this is accepted.

## Mail template and delivery outcomes

Template `backend/src/mail/templates/bill-reminder/`: `subject.txt` and `body.txt`, no
`body.html`. English only. The subject is fixed text (`Ward: a bill is due soon`) and holds no
variable.

| Variable | Value |
|---|---|
| `billName` | Provider bill description; for a debt, the account name |
| `providerName` | Source account name (the provider, or the debt account) |
| `nominalDate` | `YYYY-MM-DD` |
| `amount` | The expected amount as a decimal string, or `not set` |
| `currency` | The source account's currency |
| `calendarUrl` | `<FRONTEND_BASE_URL>/#/bank/calendar` |

The template never includes notes, a provider tax id or an account number.

The recipient is the user's current email, read at sweep time from an exported `AuthService`
method such as `findReminderRecipient(userId): Promise<{ email: string } | null>`. It returns
`null` for a missing user, a user that is not `approved`, or an empty email.

Sending uses `MailService.sendEmailTemplate`. One additive, optional parameter,
`redactRecipient`, is added: when true, `MailService` leaves `to` and the transport's `reason` out
of its log lines. The sweep sets it. Existing callers and the send semantics do not change.

| Outcome | Delivery row |
|---|---|
| Mail disabled | No row, no attempt |
| `{ status: 'sent' }` | `sent`, `sent_at` |
| No recipient | `failed`, `recipient_unavailable` |
| Rejected or thrown | `failed`, `mail_failed` |

## Reference

- [Mail module](https://github.com/darthjee/ward/blob/main/docs/agents/modules/mail.md)
- [mail.service.ts](https://github.com/darthjee/ward/blob/main/backend/src/mail/mail.service.ts)
- [auth.service.ts](https://github.com/darthjee/ward/blob/main/backend/src/auth/auth.service.ts)

## Required tests

- Two concurrent sweeps produce one claim and one send per occurrence.
- Every row of the claim table, including no second attempt on the same day.
- More than 100 owners, more than 500 attempts and the time budget: `has_more`, and repeated
  calls reach every owner.
- Mail disabled creates no row and does not mark owners.
- Disabling between the listing and the claim stops the send.
- Template variables, including a debt and a bill without an amount.
- `redactRecipient` keeps the address out of the logs; without it, logging is unchanged.
