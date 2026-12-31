# Ownership, security, caching and queries

## Decision

### Ownership and errors

- The owner is inherited through `BillPayment.source_account_id` to `bank_accounts`. The lookup
  filters by the request's owner with `ownerSqlWhere` from the guard's `OwnerContext` on that
  source account, as `payment-generated.query.ts` does, never with a hand-built filter. The
  ProviderBill join must also match the source account (see
  [model.md](model.md#source-resolution)). A reference from another owner's BillPayment never produces a
  link and never counts as `payment_generated`.
- Personal context: only the owner sees the link. Organization context: every member who can read
  the ledger sees it. Global admins get no implicit organization access.
- Roles are unchanged: an organization `user` still gets `403` on a PATCH of a payment-generated
  row.
- Path misses stay the uniform 404 and role mismatches the uniform 403. No new error code.

### Data sensitivity

The object holds only kind, id, description or account name, and nominal due date. No owner id,
account number, tax id or credential.

### Queries and memory

- A PATCH response uses one owner-scoped lookup.
- A ledger page uses **one batched query** for the ids on the page, never one per row, and stays
  outside the window-function subquery so it is not evaluated for the whole account.
- Page size (50), balances and ledger filters are unchanged. No new dependency or cached state.

### Caching

The ledger GET stays `user-scoped`. Writes stay `never` and invalidate the owner's cache, so a
rename or an undo does not leave stale data. No proxy rule or Navi warm-up change.

## Reference

- [Caching architecture](https://github.com/darthjee/ward/blob/main/docs/agents/architecture/caching.md)
- [Organizations: roles](https://github.com/darthjee/ward/blob/main/docs/agents/modules/auth/organizations.md)
- [`ledger.query.ts`](https://github.com/darthjee/ward/blob/main/backend/src/bank/transactions/ledger.query.ts)

## Required tests

- Personal and organization isolation, including a foreign BillPayment referencing the row.
- A BillPayment whose ProviderBill belongs to another account yields `bill: null`.
- Ledger query count does not grow with the number of rows.
- The existing 404 and 403 behaviour and cache classes stay as they are.
