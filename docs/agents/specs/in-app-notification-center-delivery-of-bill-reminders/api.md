# API, authorization, cache and privacy

`<base>` is the personal Bank base, as for the existing reminder routes.

## Routes

| Method | Route | Success | Errors | Cache class |
| --- | --- | --- | --- | --- |
| GET | `<base>/reminders.json` | `200 { "enabled", "in_app_enabled", "lead_days" }` | `404` organization | `user-scoped` |
| PATCH | `<base>/reminders.json` | `200`, same shape | `400`; `404` organization | `never` |
| GET | `<base>/reminder-notifications.json?page=` | `200`, list | `400`; `404` organization | `user-scoped` |
| PATCH | `<base>/reminder-notifications/:id.json` | `200`, the item | `400`; `404` | `never` |

## Preference

`PATCH` also accepts `in_app_enabled` (boolean, not `null`). At least one of `enabled`,
`in_app_enabled` and `lead_days` is required, and absent fields keep their value. Existing requests
keep working, and the response only gains a field.

## List

```json
{
  "notifications": [
    {
      "id": 12,
      "bill_name": "Internet",
      "account_name": "Acme",
      "nominal_date": "2027-01-10",
      "amount": "99.90",
      "currency": "BRL",
      "read": false
    }
  ],
  "pagination": { "page": 1, "per_page": 50, "total_pages": 1, "total_count": 1 }
}
```

- Newest first: `created_at` then `id`, descending. Read and unread items together.
- Page-based, 50 per page, as in the rest of Bank. There are no cursors.
- `page` defaults to 1. A value that is not a positive integer, a repeated or an unknown query
  parameter is `400 VALIDATION_FAILED`. A page past the end returns an empty list.
- The link to the calendar is not a field; the frontend owns the route.

## Mark read

- The body is exactly `{ "read": true }`, strictly validated. Anything else is
  `400 VALIDATION_FAILED`.
- It is idempotent: a second call keeps the first `read_at`.
- A missing, malformed or another user's id is the same uniform `404`.
- No route creates, edits the content of, or deletes an item.

## Authorization

- The owner comes from the JWT only. No request carries a user or owner id.
- Every organization caller gets the uniform `404` on all four routes, members included.
- The `PATCH` routes keep the CSRF (origin) guard. No route is public.
- The inbox is readable whatever the preference or email state.

## Cache

- Marking read invalidates the owner's `/bank` prefix, as other Bank writes do.
- The sweep stays `never`, and declares invalidation resolved after the handler: `/bank` when it
  created at least one item, nothing otherwise. Without it a cached list would hide new items. The
  scheduler must call the sweep through the proxy.
- **Accepted gap:** a sweep from the in-process worker, or one whose response is lost, clears
  nothing. The list may be stale until a Bank write or until the access token rotates, since
  `user-scoped` entries are keyed by it (15 minutes by default).
- No Navi warm-up entry.

## Reference

- [Routes: bill reminders](https://github.com/darthjee/ward/blob/main/docs/agents/backend/routes/bank.md#bill-reminders)
- [Cache invalidation](https://github.com/darthjee/ward/blob/main/docs/agents/architecture/caching.md#invalidation)
- [Sweep controller](https://github.com/darthjee/ward/blob/main/backend/src/bank/reminders/reminder-sweep.controller.ts)

## Required tests

- Defaults; each channel flag changes alone; empty and unknown bodies rejected.
- List: empty, first and later pages, past the end, bad `page` and unknown parameters, ordering, only
  the listed fields.
- Only the caller's items are listed or marked; foreign, unknown and malformed ids give `404`.
- Organization contexts get `404`; cross-origin writes are refused.
- Cache headers for each route, and sweep invalidation only when an item was created.
