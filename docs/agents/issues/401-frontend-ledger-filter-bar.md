# Frontend ledger filter bar

## Context

Add date-range and text-search controls to the shared bank account ledger UI. This sub-issue implements the frontend behavior for [#90 Ledger filters](https://github.com/darthjee/ward/issues/90) and depends on the backend ledger filter query contract.

## What needs to be done

### Expected Behavior

- A compact filter bar appears above the shared ledger on every bank account detail type.
- The UI provides:
  - text search;
  - inclusive from-date and to-date native date inputs;
  - clear-filter controls whenever a filter is active.
- A text/date change reloads the ledger at page 1.
- Search text may be debounced for text changes, while date changes apply immediately.
- Active values remain in effect while paging.
- Filter values remain in state after successful inline create, edit or delete operations.
- Clearing every filter restores the unfiltered ledger at page 1.
- Empty filtered results use the existing ledger empty/error presentation and remain successful reads.
- The UI uses the existing 400, 404 and network-error ledger patterns.
- Native date inputs follow the existing display-locale rules, but API values remain `YYYY-MM-DD`.
- The controls work under both Personal and organization UI prefixes.

### Solution

- Update the shared ledger/client code under `frontend/assets/js/components/resources/bank/common/` and the Bank transaction client.
- Send optional `q`, `date_from` and `date_to` query parameters; omit inactive or blank values.
- Reset `page` to 1 when filter state changes.
- Preserve filter state across account-ledger reloads caused by writes.
- Keep typed values stable when an edit or delete changes the result set.
- Reuse existing loading, error and account NotFound behavior rather than adding a separate route or page.
- Keep all displayed data escaped and all API text/date values outside of locale transformation for requests.

### Scope boundaries

In scope:

- Shared ledger filter controls;
- filter-aware client requests;
- page reset and state preservation;
- clear behavior;
- Jasmine coverage across account types.

Out of scope:

- category, amount, transfer or reconciliation filters;
- category search or autocomplete;
- saved searches;
- filtered exports;
- account-list or calendar filtering.

### Testing

Add Jasmine specs for:

- search text and date query encoding;
- blank/cleared filters;
- page reset on filter changes;
- filter preservation across pagination;
- filter preservation after inline create/edit/delete;
- clear-filter behavior;
- 400, 404, network and empty states;
- Personal and organization context links;
- application across regular, debt, investment and provider-expense ledgers.

Verification:

```bash
docker-compose run --rm ward_fe yarn lint
docker-compose run --rm ward_fe yarn test
```

### Dependency

Depends on the backend ledger filter query sub-issue for the `date_from`, `date_to`, `q` contract and filtered ledger response behavior.

### Backward Compatibility

Existing ledger links and UI behavior remain unchanged when no filter is active.

### Owning Module

`bank` lazy module. Owner: frontend agent.

### Enhancement Decisions

#### Scope boundaries

In scope:

- A compact, shared filter bar for Regular, Debt, Investment and Provider-Expense ledger details;
- text, `date_from` and `date_to` controls;
- filter-aware ledger requests and pagination links;
- debounced text changes and immediate date changes;
- clearing and reset-to-page-1 behavior;
- preserving filter values across paging and inline writes;
- Personal and organization route coverage;
- Jasmine unit/component coverage and lint/test verification.

Out of scope:

- category, amount, transfer or reconciliation-status controls;
- search suggestions, full-text ranking or highlighting;
- saved filters or export of filtered results;
- account-list or calendar filtering;
- server-side filter UI on a separate page.

#### State and URL choice

Use the existing hash query as the source of truth for `q`, `date_from`, `date_to` and `page`.

```text
#/bank/accounts/:accountId?page=1&q=rent&date_from=2026-01-01&date_to=2026-01-31
#/orgs/:orgId/bank/debts/:accountId?page=1&q=rent&date_from=2026-01-01
```

- Active filters remain visible on refresh and are preserved in pagination links and browser navigation.
- Switching context remounts the detail and drops stale account identity, as existing context behavior requires.
- The filter bar does not add route tables or a new page; it stays on the shared account-detail component.
- Blank values are omitted from the hash and API request.
- `page` is omitted or set to `1` on a filter change, then retained while paging.

This is preferable to component-only state because the existing ledger page already uses the hash query,
and hash state avoids losing filters on context/page remounts or reloads.

#### Controls and interaction

Render the bar above the ledger title or immediately above the ledger table in the shared
`AccountDetailHelper` render path, so all account types receive it automatically.

- Text: labeled search input, `maxLength=255`, blank/whitespace normalized before API/hash state.
- From date and to date: native `<input type="date">` controls using `YYYY-MM-DD` values; browser
  locale controls display only.
- Text changes: 300 ms debounce to avoid a request per keystroke.
- Date changes: apply immediately, reset `page` to `1`, and do not debounce.
- Active clear control: individual text/date clear controls plus one **Clear filters** action.
- Clearing every control navigates to the same detail hash with no filter parameters and `page=1`.
- A 255-character UI limit is a defense-in-depth guard; the backend remains authoritative.
- In-progress debounced text updates are cancelled on clear, unmount and account/context change.

Native date inputs should not transform values through `formatDate` or locale parsing. Form state
stores browser strings verbatim in ISO form, and `URLSearchParams` handles request encoding.

#### Client and reload behavior

Extend `BankClient.listTransactions(context, accountId, page, filters)` with an optional filter
object. Build the URL through `URLSearchParams`, append `page=1` when absent or 1, and append
only non-blank `q`, `date_from` and `date_to` values.

- `q` is trimmed by the filter hook before URL/hash/API use.
- `%`, `_`, spaces and punctuation are encoded by `URLSearchParams` and passed literally to the API.
- `BankAccountLoader` and `buildBankAccountLoadEffect` receive the filter object so account and
  ledger reloads stay paired.
- Every filter change increments or triggers the existing ledger reload path and navigates page 1.
- Inline create/edit/delete reloads call the existing `reload` callback and retain hash filters.
- Pagination updates only `page` and retains `q`, `date_from` and `date_to`.
- The inline form and typed filter values remain independent; success must not reset filter state.

If a filter change yields a reversed range or another backend `400`, the existing page alert with
Retry/Dismiss is shown. The filter values remain in the controls so the user can correct them.
A 404, session expiry or network/5xx failure follows existing ledger/load behavior.

#### Empty and loading states

- Loading follows the existing ledger “Loading…” presentation.
- A successful empty result uses the existing ledger empty presentation and successful alert state;
  it is not displayed as an account NotFound or network error.
- On page-past-the-final, the existing pagination behavior and filtered `pagination` metadata apply.
- The virtual opening row is rendered by the existing ledger table based on the server response;
  the filter bar does not compute or display balances.
- Filtering never disables inline create/edit/delete controls by itself; existing archived-account
  and role rules remain unchanged.

#### Alternative solutions

- Component-only state was rejected as it loses filters on browser back, refresh and remount.
- A separate filter route/page was rejected because all account types already share one detail path.
- Immediate text requests were rejected in favor of 300 ms debounce to reduce request/load churn.
- Local text plus server-side filtering was rejected because it cannot correct totals, hidden pages or
  running balances.
- Custom date picker components were rejected; native inputs match existing Bank date fields and
  browser accessibility behavior.
- Recalculating balances in the frontend was rejected; balances come only from the filtered API
  contract and remain account-wide per the backend issue.

#### Edge cases

- Whitespace-only search has no filter and adds no hash/API parameter.
- Clearing text, one date or every filter resets page 1 and reruns the ledger.
- Changing dates and text quickly in one session replaces stale debounced work with the latest values.
- Unmount, context switch or account switch cancels pending text work.
- Equal date bounds send one inclusive day through the backend.
- Reversed date bounds remain visible and produce the backend `400` pattern; the UI may optionally
  mark the range before submission, but must not silently clear or reorder it.
- Date values outside native input validity or malformed hash values are not silently normalized;
  they go through the existing backend validation or existing hash parsing policy.
- Opening-row placement and running balances are server-owned and remain unchanged in the UI.
- An inline write that makes a row stop matching may remove it after reload without clearing filters.

#### Backward compatibility

- With no filters, requests, hashes, ordering and pagination remain unchanged from the existing UI.
- Existing ledger links without filter params continue to work.
- Existing inline write, lock, reconciliation, transfer and role behavior is not changed.
- New optional query parameters are ignored by the UI only when absent/blank.
- No frontend storage migration or local-schema change is required.

#### Testing strategy

Add Jasmine specs at the existing Bank detail/client/controller levels:

- text/date hash and API query encoding, including blank values, spaces, `%` and `_`;
- 300 ms debounce and cancellation on clear/unmount/account-context change;
- immediate date application and page reset to 1;
- filter preservation while paging and across inline create/edit/delete reloads;
- clear one filter and clear all filters behavior;
- equal and reversed date ranges;
- 400, 404, network and 5xx ledger patterns;
- Personal and organization context links and API paths;
- shared rendering across Regular, Debt, Investment and Provider-Expense detail pages;
- empty matching sets and page-past-the-last pagination.

Test URL construction in `BankClient`, hash parsing/navigation in the filter hook/helper, and
shared rendering in the existing account-detail specs. Avoid testing account-specific copies
instead of the shared component.

Verification:

```bash
docker-compose run --rm ward_fe yarn lint
docker-compose run --rm ward_fe yarn test
```

#### Performance and security

- Debounce text input and issue only database-backed API reloads after the quiet period.
- Encode every filter with `URLSearchParams`; never concatenate raw filter text into a URL or SQL.
- Keep only filter strings and one ledger page in React state.
- Continue to render all server text, names and notes as React text; no `dangerouslySetInnerHTML`.
- Do not store financial values or typed filters in browser storage; hash state contains only
  non-sensitive query terms and dates from the user session.
- Use the existing owner-context API paths and user-scoped cache behavior.

#### Owning module and memory footprint

- Owned by the lazy `bank` frontend/client code.
- Add or update shared code under `frontend/assets/js/components/resources/bank/common/detail/`
  and `frontend/assets/js/client/bank/BankClient.js`; no new module or route registry entry is needed.
- No dependency or heavy component library is added.
- The debounce timer and filter strings are bounded (q to 255 characters); no unbounded list or
  cache is introduced, keeping the implementation small for the existing frontend bundle.

#### Data sensitivity and ownership

The ledger is personal or organization financial data. The filter bar must use the active
`OwnerContext` and existing `contextPath`/`contextHash` helpers. It must not infer or expose owner
identity and must not send filter requests through a Personal URL while an organization context is
active.

Text values belong only to the current filter state; they must not be written to persistent browser
storage or logged. Displayed search and date values are not rendered as HTML and remain escaped
by React.

#### Caching

- No new frontend route or cache warm is introduced.
- Ledger requests remain user-scoped from the backend contract.
- Every filter combination is sent as a complete API query variant, while hash state remains
  separate from the proxy cache key.
- Existing bank write reload/invalidation behavior remains unchanged; client reload is not a cache
  invalidation mechanism.

#### Dependency and references

This issue depends on [#400](https://github.com/darthjee/ward/issues/400) establishing:

- `date_from` / `date_to` inclusive validation and `q` trimming/max-length semantics;
- filtered count/page behavior and full-ledger running balances;
- virtual-opening-row behavior; and
- Personal/organization owner scoping.

References:

- [Parent epic #90](https://github.com/darthjee/ward/issues/90)
- [Shared ledger UI](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/ui.md#shared-pages)
- [Frontend owner context](https://github.com/darthjee/ward/blob/main/docs/agents/architecture/frontend/owner-context.md)

## Acceptance criteria

- [ ] A shared filter bar (text search, from-date, to-date, clear controls) appears on Regular, Debt, Investment and Provider-Expense account details, under Personal and organization prefixes.
- [ ] Filter state lives in the hash query (`q`, `date_from`, `date_to`, `page`); blank values are omitted from hash and API requests.
- [ ] Text changes are debounced by 300 ms and cancelled on clear, unmount or account/context change; date changes apply immediately.
- [ ] Every filter change resets to page 1; filters are preserved across pagination and inline create/edit/delete reloads.
- [ ] 400, 404, network and empty states follow the existing ledger patterns, keeping typed values.
- [ ] Jasmine specs cover the behavior, and `yarn lint` and `yarn test` pass in `ward_fe`.
