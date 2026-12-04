# Rewrite inbound links

Rewrite only link targets (never link text) for every inbound link whose anchor moved. Re-grep
first:

```bash
grep -rn 'routes/bank\.md' docs/agents --include='*.md' | grep -v -e 'docs/agents/issues/' -e 'docs/agents/plans/'
```

| File (current line) | Current target | New target |
|---|---|---|
| `modules/bank/accounts.md:8` | `bank.md#accounts` | `../../backend/routes/bank/accounts.md` |
| `modules/bank/debt.md:8` | `bank.md#debt-object` | `.../bank/accounts.md#debt-object` |
| `modules/bank/investment.md:8` | `bank.md#investment-object` | `.../bank/accounts.md#investment-object` |
| `modules/bank/provider-expense.md:11` | `bank.md#provider-expense-object` | `.../bank/accounts.md#provider-expense-object` |
| `modules/bank/provider-expense.md:12` | `bank.md#accountant-hand-off` | `.../bank/accountant.md` |
| `modules/bank/transactions.md:7` | `bank.md#transactions` | `.../bank/transactions.md` |
| `modules/bank/bills.md:9` | `bank.md#bills-and-calendar` | `.../bank/bills.md`, plus a second link to `.../bank/calendar.md` in the same sentence (only link that gains a target) |
| `modules/bank/bills.md:10`, `:38` | `bank.md#provider-bills` | `.../bank/provider-bills.md` |
| `modules/bank/bills.md:230` | `bank.md#calendar-envelope-and-totals` | `.../bank/calendar.md#calendar-envelope-and-totals` |
| `modules/bank/reconciliation.md:6`, `modules/bank/ui.md:75` | `bank.md#reconciliations` | `.../bank/reconciliations.md` |
| `modules/bank/reconciliation.md:120`, `:163` | `bank.md#reconciliation-locks-on-existing-routes` | `.../bank/reconciliations.md#reconciliation-locks-on-existing-routes` |
| `modules/bank/reconciliation.md:258` | `bank.md#reconciliation-caching` | `.../bank/reconciliations.md#reconciliation-caching` |
| `specs.md:74` | `backend/routes/bank.md#reconciliations` | `backend/routes/bank/reconciliations.md` |

(`...` = `../../backend/routes` for files under `modules/bank/`.)

Unchanged: `#settings` (`modules/bank/transactions.md:8`), `#minimum-role`
(`modules/auth/organizations.md:71`, `modules/bank.md:96`, `specs.md:75`) and bare-page links
(`modules/auth/organizations.md:194`, `modules/bank.md:30`, `summary.md:49`, `specs.md:76`,
`:78`).

## Files to Change

- `docs/agents/modules/bank/accounts.md` — link target
- `docs/agents/modules/bank/debt.md` — link target
- `docs/agents/modules/bank/investment.md` — link target
- `docs/agents/modules/bank/provider-expense.md` — two link targets
- `docs/agents/modules/bank/transactions.md` — `#transactions` link target
- `docs/agents/modules/bank/bills.md` — four links (one gains a calendar link)
- `docs/agents/modules/bank/reconciliation.md` — four link targets
- `docs/agents/modules/bank/ui.md` — link target
- `docs/agents/specs.md` — Reconciliation row link target
