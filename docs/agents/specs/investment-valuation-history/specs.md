# Spec: investment valuation history

- **Status:** Implementing
- **Origin:** #92
- **Folded by:** #429

Historical balances and performance of an investment account, derived from its ledger. Bank
module only.

## Purpose

This spec is the one contract the backend and frontend implementation issues of Epic #92 build
against. It is written before those issues are created.

## Product decision

- The ledger balance is the only source of current value. History is derived from the opening
  anchor and the transactions: no snapshot table, no stored current value, no stored daily points.
- Investment transactions gain a movement classification: `application`, `withdrawal`,
  `yield` or `other`. Only `application` and `withdrawal` are external cash flows.
- Performance is the gain net of external cash flows, plus a Modified Dietz percentage.
- All values are in the account currency. Nothing is aggregated or converted.

## Scope

In scope: classification storage and legacy migration, derived history and returns, API, UI,
ownership, caching, compatibility and tests.

Out of scope: per-asset holdings, broker imports, automatic yield, fee or tax computation,
snapshots, projected or future-dated values, cross-currency reporting
([#88](https://github.com/darthjee/ward/issues/88)) and changes to investment ownership.

## Parts

- [model.md](model.md): classification storage, write paths and migration (backend).
- [history-and-returns.md](history-and-returns.md): ranges, balances, series and Modified Dietz
  (backend).
- [api.md](api.md): requests, responses, validation and compatibility (backend, frontend).
- [ui.md](ui.md): chart, ranges and classified entry (frontend).
- [security.md](security.md): ownership, roles, archive, privacy and caching (backend, frontend).
- [testing.md](testing.md): test matrix and acceptance criteria (backend, frontend).

The backend implementation comes before the frontend one.

## Fold map

| Part / section | Destination |
| --- | --- |
| hub: Purpose, Scope | `drop` |
| hub: Product decision | `docs/agents/modules/bank/investment.md` |
| hub: Future epics | `drop` (there are none) |
| hub: Reference, Required tests | `drop` (delivery notes) |
| `model.md` | `docs/agents/modules/bank/investment.md` and `docs/agents/modules/bank/transactions.md` and `docs/agents/modules/bank/transfers.md` |
| `history-and-returns.md` | `docs/agents/modules/bank/investment.md` |
| `api.md` | `docs/agents/backend/routes/bank/accounts.md` (history route) and `docs/agents/backend/routes/bank/transactions.md` (classification) |
| `ui.md` | `docs/agents/modules/bank/ui.md` |
| `security.md` | `docs/agents/backend/routes/bank/accounts.md` and `docs/agents/architecture/caching.md` |
| `testing.md` | `drop` (delivery notes) |

## Future epics

None. This spec defers nothing that Epic #92 asked for. The exclusions in [Scope](#scope) are
product exclusions or already tracked.

## Reference

- [Issue #430](https://github.com/darthjee/ward/issues/430)
- [Epic #92](https://github.com/darthjee/ward/issues/92)
- [Fold issue #429](https://github.com/darthjee/ward/issues/429)
- [Bank: investment accounts](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/investment.md)
- [Bank: transactions](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/transactions.md)

## Required tests

See [testing.md](testing.md).
