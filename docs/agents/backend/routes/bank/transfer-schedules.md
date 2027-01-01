# Routes — Bank → Transfer schedules

[Routes — Bank](../bank.md) holds the base paths, shared rules and minimum role. Rules behind
these routes: [Bank — Scheduled transfers](../../../modules/bank/transfer-schedules.md).

## Endpoints

`TransferSchedulesController` is owner-scoped, so every route exists under `/bank` and
`/orgs/:orgId/bank`. `<s>` is `<base>/transfer-schedules/:scheduleId`.

| Method | Route | Success | Min role | Cache class |
|---|---|---|---|---|
| GET | `<base>/transfer-schedules.json` | `200 { "transfer_schedules": [...], "pagination" }` | member | `user-scoped` |
| POST | `<base>/transfer-schedules.json` | `201 { "transfer_schedule" }` | `user` | `never` |
| GET | `<s>.json` | `200 { "transfer_schedule" }` | member | `user-scoped` |
| PATCH | `<s>.json` | `200 { "transfer_schedule" }` | `user` | `never` |
| DELETE | `<s>.json` | `204` | `admin` | `never` |
| POST | `<s>/pause.json`, `<s>/resume.json`, `<s>/stop.json` | `200 { "transfer_schedule" }` | `user` | `never` |
| GET | `<s>/occurrences.json` | `200 { "occurrences": [...], "pagination" }` | member | `user-scoped` |
| POST | `<s>/occurrences/:nominalDate/skip.json` | `200 { "occurrence" }` | `user` | `never` |
| DELETE | `<s>/occurrences/:nominalDate/skip.json` | `204` | `admin` | `never` |

Lists page with `?page=`, 50 rows. Schedules sort by status (`active`, `paused`, `stopped`) then
id; occurrences by nominal date, newest first.

> Folded from spec `docs/agents/specs/recurring-transfers/specs.md` by #428.

## Request bodies

Read with `@StrictBody()`.

| Field | Create | PATCH | Rule |
|---|---|---|---|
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
- An owner has at most **100** schedules that are not `stopped` (so one owner cannot delay the
  shared sweep); a create beyond that is `409 TRANSFER_SCHEDULE_LIMIT`. The count takes no owner
  lock, so a small overshoot from concurrent creates is accepted.
- The currency exponent of `amount` comes only from an **owner-scoped** source lookup. When the
  source does not resolve, the decimal check is skipped and the answer is the uniform
  `422 ACCOUNT_NOT_FOUND`.
- A PATCH that changes accounts **without** `amount` is `422 CURRENCY_MISMATCH` when the
  resulting accounts' currency differs from the stored `currency`. With `amount`, the new currency
  is saved. Minor units are never reinterpreted.
- Accounts are validated on create, and on a PATCH that sends `amount` or an account id, against
  the resulting pair. Other edits work even while an account is archived.

> Folded from spec `docs/agents/specs/recurring-transfers/specs.md` by #428.

## Errors

Check order is **404 → 400 → 422 → 409**.

| Response | Case |
|---|---|
| `404` | Schedule unknown or of another owner or context; non-member `:orgId`; syntactically invalid `:nominalDate` |
| `400 VALIDATION_FAILED` | Invalid body, unknown field, `ends_on` before `starts_on`, invalid `page` |
| `422 TRANSFER_SAME_ACCOUNT` | Source and destination are the same |
| `422 ACCOUNT_NOT_FOUND` | Either account missing, of another owner, of a disallowed type (`provider_expense`, `credit_card`), or an archived destination. One uniform body |
| `422 CURRENCY_MISMATCH` | The accounts' currencies differ |
| `422 INVALID_OCCURRENCE` | Skip of a date that does not meet the [skip rules](../../../modules/bank/transfer-schedules.md#skip) |
| `409 ACCOUNT_ARCHIVED` | Archived source |
| `409 TRANSFER_SCHEDULE_LIMIT` | Create beyond 100 non-stopped schedules of the owner |
| `409 SCHEDULE_STOPPED` | Action not allowed on a stopped schedule |
| `409 OCCURRENCE_ALREADY_RECORDED` | Skip of a period that already has an outcome |
| `409 OCCURRENCE_NOT_SKIPPED` | Unskip without a `skipped` row, or with a past nominal date |
| `409 CONCURRENT_UPDATE` | Deadlock or lock timeout |

> Folded from spec `docs/agents/specs/recurring-transfers/specs.md` by #428.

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

Generated pairs carry `schedule_id` in the
[`transfer` field](transfers.md#the-transfer-field).

> Folded from spec `docs/agents/specs/recurring-transfers/specs.md` by #428.

## Sweep

`POST /bank/transfer-schedules/sweep.json` — `TransferScheduleSweepController`. Not owner-scoped
(no organization form), `@Public()`, body ignored; it loads the lazy `BankModule` only after the
guard passes.

| Header | Success | Errors | Cache class |
|---|---|---|---|
| `X-Ward-Sweep-Secret` | `200 { "processed": 3, "generated": 2, "suppressed": 1, "failed": 0, "has_more": false }` | `404` missing, wrong or unset secret | `never` |

- The header is compared in constant time with `WARD_TRANSFER_SWEEP_SECRET`.
- `processed` counts schedules marked swept. Counts only: no names, amounts or owner ids.
- It invalidates the cache of the owners it wrote
  ([Caching](../../../architecture/caching.md#scheduled-transfers)).
- Batching, transactions and retries:
  [Bank — Scheduled transfers → Sweep](../../../modules/bank/transfer-schedules.md#sweep).

> Folded from spec `docs/agents/specs/recurring-transfers/specs.md` by #428.
