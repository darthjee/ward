# Routes — Bank → Calendar

[Routes — Bank](../bank.md) holds the base paths, shared rules and minimum role.

Served by `CalendarController`, delegating to the lazy `CalendarService`; the occurrence-generation rules are in [Bank — Bills → Calendar](../../../modules/bank/bills/calendar.md).

| Method | Route | Body | Success | Errors | Cache class |
|---|---|---|---|---|---|
| GET | `<base>/calendar.json?from=&to=` | — | `200 { occurrences, totals }` | `400 VALIDATION_FAILED` (missing / invalid / repeated date, `from > to`, `to − from` over 366 days) | `user-scoped` |
| GET | `<base>/calendar/overdue.json` | — | `200 { occurrences, totals }`, oldest first | `404` non-member `:orgId` | `user-scoped` |

## Calendar envelope and totals

```json
{
  "occurrences": [
    {
      "kind": "provider_bill", "source_account": { "id": 12, "name": "Vivo Fibra", "type": "provider_expense" },
      "source_bill": { "id": 31, "description": "Internet" },
      "bill": null, "nominal_date": "2026-11-08", "effective_date": "2026-11-09",
      "expected_amount": "149.90", "currency": "BRL", "status": "open", "payment": null,
      "default_paying_account": { "id": 3, "name": "Nubank" }
    },
    {
      "kind": "credit_card", "source_account": { "id": 20, "name": "Visa", "type": "credit_card" },
      "source_bill": null,
      "bill": null, "nominal_date": "2026-11-15", "effective_date": "2026-11-16",
      "expected_amount": "320.00", "currency": "BRL", "status": "open", "payment": null,
      "default_paying_account": null
    }
  ],
  "totals": [ { "currency": "BRL", "expected": "469.90", "paid": "0.00", "open": "469.90" } ]
}
```

- `kind` is the `OccurrenceKind`: `debt`, `provider_bill` (recurring provider bill), `bill`
  (one-off) or `credit_card` (card statement). `source_bill: { id, description }` is set for both
  provider kinds and `null` for debts and cards; `notes` never appears. `status` is `open`, `overdue`, `paid` or `skipped`;
  `payment` is `{ id, status, paid_on, amount, paying_account: { id, name } | null }` or `null`.
- `calendar.json` lists the occurrences whose **effective** date is in `[from, to]`, sorted by
  `effective_date`, then `kind`, the source bill id, the source account id and the one-off bill
  id. `overdue.json` lists every
  open occurrence with an effective date before UTC today, oldest first.
- **Totals** — one entry per currency (sorted by code), never summed across currencies; an
  empty range answers `totals: []`. `calendar.json`: `{ currency, expected, paid, open }`
  (occurrences without an expected amount count toward neither `expected` nor `open`; skipped
  ones toward neither `paid` nor `open`). `overdue.json`: `{ currency, open }`. Card balances are
  revolving: an unpaid statement is also inside the next one's amount, so both count in `open`.
- A schedule exists only when `due_day` and `bills_from` are set, `show_in_calendar` is `true`
  and the account is not archived; one-off bills of archived providers are hidden too. A card also
  needs `closing_day`; its statements appear once closed, when money is owed or they were paid /
  skipped (`expected_amount` may then be `null`) — see
  [Statements as bills](../../../modules/bank/credit-card.md#statements-as-bills).
