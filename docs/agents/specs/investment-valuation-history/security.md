# Security, privacy and caching

## Access

- The history route follows the ledger read: the owner in the personal context, any member in an
  organization context. Non-members, unowned, missing, malformed and non-investment ids all get
  the same uniform `404`, before any `403`.
- Queries are scoped to the owner. The type check is explicit, since every account type has a
  ledger.
- Writing `classification` needs the role of the write that carries it (`user`). A
  payment-generated row keeps its `admin` rule for any edit.

## Archived accounts and locks

- Archived investments: history and ledger are readable; create, edit and delete answer
  `409 ACCOUNT_ARCHIVED`.
- On a cleared row, `classification` stays editable, like `description`: it changes no
  balance. `amount` and `date` stay locked.

## Privacy

- Financial request and response bodies are not logged.
- The new values are numbers, dates and a closed list; user text is still rendered escaped.

## Caching

- The history read is `user-scoped`. Writes stay `never`, and their existing owner-prefix
  invalidation covers `history.json`.
- Navi warms nothing.
- A cached response to a request without `to` can outlive midnight until a write or the token
  expiry. This is accepted: the UI shows the effective range the response states.

## Reference

- [Caching](https://github.com/darthjee/ward/blob/main/docs/agents/architecture/caching.md)
- [Organizations: roles](https://github.com/darthjee/ward/blob/main/docs/agents/modules/auth/organizations.md#roles)

## Required tests

See [API and authorization](testing.md#api-and-authorization).
