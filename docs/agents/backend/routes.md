# Routes

Per-endpoint reference for backend routes, one file per domain, complementing the
entity/event-focused `docs/agents/modules/` pages.

- [Auth](routes/auth.md) — `/auth/*.json`: login, register, refresh, logoff, status, recovery,
  device authorization; plus the organization routes (`/orgs.json`, `/orgs/:orgId.json`).
  The index holds the cross-cutting rules (shared behavior, access token cookie, source
  files); each part holds one flow:
  - [Sessions](routes/auth/sessions.md)
  - [Password recovery](routes/auth/password-recovery.md)
  - [Device authorization](routes/auth/device-authorization.md)
  - [Account](routes/auth/account.md)
  - [Organizations](routes/auth/organizations.md)
- [Admin](routes/admin.md) — `/admin/users/*.json`: user search, edit, approve, deny, recovery
  tools
- [Bank](routes/bank.md) — `/bank/*.json` and `/orgs/:orgId/bank/*.json`: accounts
  (regular, debt, investment and provider-expense), transactions and the paginated ledger,
  linked transfers,
  the accountant hand-off, bills and the calendar (one-off bills, pay / skip / undo, bill
  history), settings. The index holds the cross-cutting rules (base paths, shared rules,
  minimum role, settings); each part holds one controller (or a tightly coupled pair):
  - [Accounts](routes/bank/accounts.md)
  - [Transactions](routes/bank/transactions.md)
  - [Transfers](routes/bank/transfers.md)
  - [Accountant hand-off](routes/bank/accountant.md)
  - [Calendar](routes/bank/calendar.md)
  - [Bills](routes/bank/bills.md)
  - [Provider bills](routes/bank/provider-bills.md)
  - [Reconciliations](routes/bank/reconciliations.md)

Future backend modules add their own entry here as they land.

When a domain page is split, it uses `<domain>.md` (an index with the cross-cutting rules) plus
`<domain>/<part>.md` (one part per controller, tightly coupled controller pair, or flow when a
single controller holds most of a domain's endpoints), as `bank` (per controller) and `auth`
(per flow) do.
