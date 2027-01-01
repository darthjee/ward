# API and UI

## Routes

`TransferSchedulesController`, declared with `@OwnerScopedController('bank')`, so every route
exists under `/bank` and `/orgs/:orgId/bank`. The
[shared bank rules](https://github.com/darthjee/ward/blob/main/docs/agents/backend/routes/bank.md#shared-rules)
apply: JWT, `@StrictBody()`, uniform `404` before `403`, no owner fields, amounts as decimal
strings. `<s>` is `<base>/transfer-schedules/:scheduleId`.

| Method | Route | Success | Min role | Cache class |
| --- | --- | --- | --- | --- |
| GET | `<base>/transfer-schedules.json` | `200 { "transfer_schedules": [...], "pagination" }` | member | `user-scoped` |
| POST | `<base>/transfer-schedules.json` | `201 { "transfer_schedule" }` | `user` | `never` |
| GET | `<s>.json` | `200 { "transfer_schedule" }` | member | `user-scoped` |
| PATCH | `<s>.json` | `200 { "transfer_schedule" }` | `user` | `never` |
| DELETE | `<s>.json` | `204` | `admin` | `never` |
| POST | `<s>/pause.json`, `<s>/resume.json`, `<s>/stop.json` | `200 { "transfer_schedule" }` | `user` | `never` |
| GET | `<s>/occurrences.json` | `200 { "occurrences": [...], "pagination" }` | member | `user-scoped` |
| POST | `<s>/occurrences/:nominalDate/skip.json` | `200 { "occurrence" }` | `user` | `never` |
| DELETE | `<s>/occurrences/:nominalDate/skip.json` | `204` | `admin` | `never` |

- Lists page with `?page=`, 50 rows. Schedules sort by status (`active`, `paused`, `stopped`)
  then id; occurrences by nominal date, newest first.
- The sweep route is in [execution.md](execution.md#sweep-route).

## Request bodies

| Field | Create | PATCH | Rule |
| --- | --- | --- | --- |
| `source_account_id` | required | optional | Positive integer |
| `destination_account_id` | required | optional | Positive integer |
| `amount` | required | optional | Positive decimal string in the source currency's exponent, at most 10¹³ minor units |
| `description` | optional | optional | Trimmed, at most 255 code points; blank or `null` clears |
| `notes` | optional | optional | Trimmed, at most 2000 code points; blank or `null` clears |
| `frequency` | required | rejected | `monthly` or `yearly` |
| `due_day` | required | optional | Integer 1 to 31 |
| `due_month` | required if `yearly` | optional (`yearly` only) | Integer 1 to 12; rejected on `monthly` |
| `starts_on` | optional, default today | optional | Any real `YYYY-MM-DD` date |
| `ends_on` | optional | optional, `null` clears | Real date, not before `starts_on` |

- An empty PATCH body is `400 VALIDATION_FAILED`.
- An owner has at most **100** schedules that are not `stopped`. Create beyond that is
  `409 TRANSFER_SCHEDULE_LIMIT`. This keeps one owner from delaying the shared sweep. It is
  counted inside the create transaction with no owner lock, so a small overshoot from concurrent
  creates is accepted. `stopped` schedules are never swept and do not count.
- The currency exponent of `amount` comes only from an **owner-scoped** source lookup. When the
  source does not resolve (unknown, foreign or disallowed type), the decimal check is skipped and
  the answer is the uniform `422 ACCOUNT_NOT_FOUND`.
- A PATCH that changes accounts **without** `amount` is `422 CURRENCY_MISMATCH` when the
  resulting accounts' currency differs from the stored `currency`. With `amount`, the new currency
  is saved. Minor units are never reinterpreted.
- Accounts are validated on create, and on a PATCH that sends `amount` or an account id, against
  the resulting pair. Other edits work even while an account is archived.

## Errors

Check order is **404 → 400 → 422 → 409**.

| Response | Case |
| --- | --- |
| `404` | Schedule unknown or of another owner or context; non-member `:orgId` |
| `400 VALIDATION_FAILED` | Invalid body, unknown field, `ends_on` before `starts_on`, invalid `page` |
| `422 TRANSFER_SAME_ACCOUNT` | Source and destination are the same |
| `422 ACCOUNT_NOT_FOUND` | Either account missing, of another owner, of a disallowed type (`provider_expense`, `credit_card`), or an archived destination. One uniform body |
| `422 CURRENCY_MISMATCH` | The accounts' currencies differ |
| `422 INVALID_OCCURRENCE` | Skip of a date that does not meet the [skip rules](lifecycle.md#skip) |
| `409 ACCOUNT_ARCHIVED` | Archived source |
| `409 TRANSFER_SCHEDULE_LIMIT` | Create beyond 100 non-stopped schedules of the owner |
| `409 SCHEDULE_STOPPED` | Action not allowed on a stopped schedule |
| `409 OCCURRENCE_ALREADY_RECORDED` | Skip of a period that already has an outcome |
| `409 OCCURRENCE_NOT_SKIPPED` | Unskip without a `skipped` row, or with a past nominal date |
| `409 CONCURRENT_UPDATE` | Deadlock or lock timeout |

A syntactically invalid `:nominalDate` is treated like an invalid `:dueDate` of the bill
occurrence routes.

## Responses

```json
{ "id": 7,
  "source_account": { "id": 3, "name": "Checking", "type": "regular", "archived": false },
  "destination_account": { "id": 12, "name": "Savings", "type": "investment", "archived": false },
  "amount": "150.00", "currency": "BRL", "description": null, "notes": null,
  "frequency": "monthly", "due_day": 5, "due_month": null,
  "starts_on": "2027-01-01", "ends_on": null, "status": "active",
  "next_occurrence": { "nominal_date": "2027-01-05", "effective_date": "2027-01-05" },
  "blocked_reason": null,
  "created_at": "…", "updated_at": "…" }
```

- `blocked_reason` is derived from the accounts now: `account_archived`, `account_unavailable`,
  `currency_mismatch` or `null`.
- `currency` is the schedule's saved currency, and `amount` is formatted with it.

```json
{ "nominal_date": "2026-12-05", "effective_date": "2026-12-07", "state": "generated",
  "reason": null, "transfer_id": 9, "source_account": { "id": 3, "type": "regular" } }
```

- `transfer_id` is `null` once the pair was deleted or unlinked.
- `source_account` is the account of the pair's source transaction (not the schedule's current
  source), read in one batched query; `null` when `transfer_id` is `null`.

## Transaction marker

The existing [`transfer` field](https://github.com/darthjee/ward/blob/main/docs/agents/backend/routes/bank/transfers.md#the-transfer-field)
gains `schedule_id` (integer or `null`): the schedule that generated the pair. It is filled by the
same batched counterpart query (no extra query per row). It is additive; the frontend treats a
missing value as `null`.

## Screens

Under the active context's `<ui>` (`#/bank` or `#/orgs/:orgId/bank`):

- **Bank menu**: **Scheduled transfers**, before **Calendar**. Switching context lands on the
  same list.
- **List** (`<ui>/transfer-schedules`): description (or "source → destination"), accounts,
  amount, frequency, next date, status and a blocked warning; **New scheduled transfer**; empty
  state; pagination.
- **Form** (new and edit): source and destination selects (active `regular`, `debt` and
  `investment` accounts of the owner; destination limited to the source's currency), amount,
  frequency (read-only on edit), due day, due month when yearly, start and optional end date,
  optional description and notes. A hint explains the weekend shift and that past dates are not
  created.
  - Edit sends **only changed fields**, so notes or `ends_on` can be saved while an account is
    unusable.
  - The selects keep the schedule's current account, labelled archived or unavailable, even when
    it is not eligible.
  - When `blocked_reason` is `currency_mismatch`, edit always sends `amount`, labelled and parsed
    in the source account's current currency, which refreshes `currency`.
- **Detail**: every field, next occurrence, actions (Edit, Pause / Resume, Stop, Delete, Skip
  next), and the occurrence history with state and reason, Unskip where allowed, and for a
  generated pair a link to the account of the occurrence's `source_account`, in that type's
  section. Stop and Delete ask for confirmation, saying existing transfers are kept.
- **Skip next** shows only when `next_occurrence` is not `null` and its nominal date is at most
  366 days ahead. So a paused schedule has no skip control, although the route accepts it.
- **Ledger marker**: a linked row with `schedule_id` also shows "Scheduled", linking to the
  schedule.
- Controls follow `useCan`: readers see no writes; Delete and Unskip need the `admin` level.
- States: loading, error alert, and `NotFound` on a `404`. A `409` reloads the record and shows
  a readable message.
- The Calendar does **not** change. Previewing future transfers there is a
  [future epic](specs.md#future-epics).

## Reference

- [Routes: bank](https://github.com/darthjee/ward/blob/main/docs/agents/backend/routes/bank.md)
- [Routes: transfers](https://github.com/darthjee/ward/blob/main/docs/agents/backend/routes/bank/transfers.md)
- [Bank UI](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/ui.md)
- [Epic #228](https://github.com/darthjee/ward/issues/228)

## Required tests

See [API](testing.md#api) and [Frontend](testing.md#frontend).
