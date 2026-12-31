# Backend ledger filter query

## Context

Add date-range and text-search filtering to the owner-scoped ledger query for a bank account.
This sub-issue implements the backend contract for [#90 Ledger filters](https://github.com/darthjee/ward/issues/90). The frontend sub-issue will follow after this API is established.

## What needs to be done

### Expected Behavior

- `GET <base>/accounts/:accountId/transactions.json` accepts optional `page`, `date_from`, `date_to` and `q` query parameters.
- `date_from` and `date_to` use inclusive `YYYY-MM-DD` values. A reversed or malformed range answers `400`.
- `q` is trimmed, may contain spaces and punctuation, and has a maximum length of 255 characters.
- Blank `q` and omitted filters mean no filter. `%` and `_` are literal characters, not SQL wildcards.
- Text search matches case-insensitively across `description`, `notes` and `counterparty` only.
- Date and text predicates combine with AND semantics.
- Filtering applies before pagination and changes `total_count` and `total_pages` to include only matching transactions.
- Page 1 remains the default and a page past the final result returns `transactions: []` and `opening: null`.
- Running balances remain account balances: apply filters only to returned/paginated rows, not to the window calculation for `balance` across the full ledger.
- The virtual opening row appears only on the final page and keeps the existing opening-anchor semantics.
- Existing transfer, reconciliation and `payment_generated` fields remain present on matching ledger rows.
- Unknown, foreign or wrong-context accounts remain `404`. Validation errors answer `400` before account data is read.

### Solution

- Add a strict query DTO for `page`, `date_from`, `date_to` and `q` under `backend/src/bank/transactions/`.
- Build parameterized date and text predicates in the existing ledger query. Do not concatenate user text into SQL.
- Escape literal `%`/`_` behavior at the SQL parameter level so it cannot act as a wildcard.
- Keep the existing owner and account lookup guards and preserve the 50-row page size.
- Preserve the existing envelope, ordering and cache class:
  - newest first, then by `id` newest first within a day;
  - `user-scoped` GET;
  - the cache key includes the complete query variant.
- Keep all existing transaction lock, role and write-invalidation behavior unchanged.

### Scope boundaries

In scope:

- Backend query validation and parameterized filtering;
- filter-aware count/pagination;
- running-balance correctness;
- virtual-opening-row behavior;
- owner, account and Personal/organization route coverage.

Out of scope:

- category, amount, transfer or reconciliation-status filters;
- frontend controls;
- migrations or new entities;
- category search, full-text ranking or ledger export.

### Testing

Add or update Jest specs for:

- omitted/blank/malformed/reversed date inputs and text-length validation;
- literal `%` and `_` search text;
- date-only, text-only and combined filters;
- inclusive start/end dates and equal-date ranges;
- filtered count, page count and page-past-the-last behavior;
- empty matching sets;
- opening-row placement;
- running balances across first, middle and final pages with hidden rows;
- Personal and organization owner scoping;
- unknown/foreign/wrong-context account IDs;
- preserved transfer, reconciliation and payment-generated fields.

Verification:

```bash
docker-compose run ward_tests yarn coverage
docker-compose run --rm ward_tests yarn test:integration
docker-compose run ward_tests yarn lint
```

### Backward Compatibility

No filter parameters preserve the current ledger response, ordering, pagination and running balances. No migration or backfill is required. Existing bank writes continue to invalidate the owner cache subtree.

### Owning Module

`bank` lazy module. Owner: backend agent.

### Enhancement Decisions

#### Scope boundaries

In scope:

- Optional `page`, `date_from`, `date_to` and `q` ledger query parameters;
- strict validation and parameterized SQL;
- filter-aware count and pagination;
- running balances calculated over the full account ledger;
- virtual-opening-row behavior under filters;
- unit, integration and e2e verification for Personal and organization owners.

Explicitly out of scope:

- category, amount, transfer or reconciliation-status filters;
- full-text indexes, ranking or highlighting;
- autocomplete or saved searches;
- frontend controls or migration/export behavior;
- a migration or new database table.

#### API contract choice

Use a dedicated `ListLedgerQueryDto` and the existing owner-scoped ledger route:

```text
GET <base>/accounts/:accountId/transactions.json
    ?page=<positive integer>
    &date_from=<YYYY-MM-DD>
    &date_to=<YYYY-MM-DD>
    &q=<trimmed text, max 255 code points>
```

- `page` remains positive-integer validation through `parsePage`.
- `date_from` and `date_to` use `IsCalendarDate` and must not reverse.
- `q` is trimmed; blank and omitted values mean no text filter.
- Repeated parameters, arrays and unknown query keys answer `400`.
- Validation must complete before owner/account lookup.

This is preferable to separate search and ledger endpoints because pagination, ownership and the
running balance already belong in one ledger read.

#### Query implementation

- Count matching transactions with parameterized predicates for `date_from`, `date_to` and `q`.
- Keep the window subquery over the account's complete ledger: `SUM(t.amount) OVER (ORDER BY
  t.date, t.id ROWS UNBOUNDED PRECEDING)` must not receive filter predicates.
- Apply date/text predicates to a separate outer query layer before `LIMIT/OFFSET`, while retaining
  the full-ledger cumulative value on every returned row.
- Keep the existing `before_anchor` calculation independent of filters.
- Use `LOCATE(LOWER(?), LOWER(description))` plus equivalent predicates for `notes` and
  `counterparty`; this is literal contained-text matching and needs no SQL wildcard escaping.
- Do not include account names, categories, amounts, IDs or reconciliation fields in text search.
- Reuse the existing batched transfer, reconciliation and payment-generated lookups for returned
  rows only.

#### Edge cases

- An equal date range is one inclusive day.
- A one-sided date range imposes no lower or upper bound on the opposite side.
- Blank `q` is no text filter; a 256-code-point or repeated/array value is `400`.
- Apostrophes, Unicode, spaces and literal `%`/`_` are parameter values, never SQL syntax or
  wildcards.
- A filter with no matches returns a successful empty ledger with `total_count: 0`,
  `total_pages: 1`, `transactions: []` and the virtual opening row on page 1.
- A page beyond the final result returns `transactions: []` and `opening: null`.
- The opening row remains account-wide and is not counted or duplicated as a matching transaction.
- An inline edit that removes a row from the active filter is reflected after the frontend reload;
  no backend special-case is needed.

#### Alternative solutions

- Client-side filtering was rejected: it cannot see matches on unloaded pages and cannot produce
  correct totals or balances.
- A separate search endpoint was rejected: it would duplicate owner/account resolution and split
  pagination from balance semantics.
- A POST search body was rejected: ledger reads stay GET and retain cache-key and bookmark behavior.
- Escaping `%`/`_` inside `LIKE` was rejected in favor of `LOCATE`, which makes text literal and
  avoids wildcard ambiguity.
- Filtering inside the window subquery was rejected because it would change balances for rows whose
  preceding hidden transactions are omitted.

#### Backward compatibility

- With no filters, SQL, row order, balance calculations and the response envelope remain unchanged.
- Existing links and callers without query parameters keep working.
- `page` past the last page keeps its existing successful-empty behavior.
- No migration or backfill is needed.
- Existing writes, lock checks and bank cache invalidation remain unchanged.

#### Testing strategy

Keep unit and integration coverage separated:

- `LedgerQuery` specs verify SQL predicates and parameter arrays, with the full-ledger window kept
  separate from the filtered outer result set.
- `TransactionService` specs verify filtered count, pagination, opening-row placement and owner
  lookup failures.
- Real-MySQL integration specs verify running balances on first/middle/last filtered pages,
  backfilled rows and the opening anchor.
- E2e specs verify strict query validation, Personal and organization scope, empty sets and
  page-past-the-last behavior.
- Existing reconciliation, transfer, category and payment-generated ledger coverage must remain green.

Recommended command set:

```bash
docker-compose run ward_tests yarn coverage
docker-compose run --rm ward_tests yarn test:integration
docker-compose run ward_tests yarn lint
```

#### Performance and security

- Every query starts from the existing owner-scoped account lookup.
- Every text/date value is passed as a SQL parameter; no user text is interpolated into SQL.
- Repeated/unknown params and oversized text are rejected before database work.
- Reuse the existing `(account_id, date, id)` index for account/date work.
- Text search is a bounded `LIKE`/locate-style scan for V1; no full-text index or cross-account
  search is introduced.
- The response remains financial data and must stay owner-scoped and unrendered as raw HTML.
- No index or migration is needed before measured query-volume pressure appears.

#### Owning module and memory footprint

- Owned by the lazy `bank` module.
- Changes are confined to the transaction controller, DTO, service and ledger query plus tests.
- No new entity, service dependency, queue, cache or heavy library is added.
- Filtering is database-side and keeps only one 50-row page in memory.
- It has no meaningful idle cost on the Render free tier.

#### Data sensitivity and ownership

Ledger rows contain personal or financial data. Reads must continue to use `OwnerContextGuard`,
`AccountService.findOwned` and the uniform 404 behavior. A Personal route may read only Personal
accounts; an organization route may read only accounts owned by that organization and available to
an authorized member.

The text query itself is not logged or returned as an owner field. Filtered responses carry exactly
the same owner-scoped fields as unfiltered ledgers.

#### Caching

- Keep `GET` as `CacheClass.UserScoped`.
- Keep the route in the bank owner cache subtree and do not add Navi warming.
- Every distinct query combination remains a distinct proxy cache-key query variant.
- Writes continue to invalidate the whole owner prefix; no per-filter invalidation is needed.
- Malformed requests carry normal validation behavior and are not cached as successful responses.

#### References

- [Parent epic #90](https://github.com/darthjee/ward/issues/90)
- [Ledger rules](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/transactions.md#ledger)
- [Ledger route](https://github.com/darthjee/ward/blob/main/docs/agents/backend/routes/bank/transactions.md#ledger-envelope-and-pagination)
- [API caching](https://github.com/darthjee/ward/blob/main/docs/agents/architecture/caching.md)

## Acceptance criteria

- [ ] The ledger route accepts optional `page`, `date_from`, `date_to` and `q`; without filters the response is unchanged.
- [ ] Reversed or malformed dates, oversized `q`, repeated, array and unknown parameters answer `400` before any account data is read.
- [ ] `q` matches literally and case-insensitively across `description`, `notes` and `counterparty` only, combined with date filters using AND.
- [ ] `total_count` and `total_pages` reflect only matching transactions.
- [ ] `balance` is computed over the full account ledger, and the opening row keeps its existing semantics.
- [ ] Unknown, foreign and wrong-context accounts answer `404` on Personal and organization routes.
- [ ] Unit, integration and e2e specs cover the behavior; coverage and lint pass.
