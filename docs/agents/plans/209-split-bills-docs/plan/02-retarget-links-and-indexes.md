# Retarget inbound links and list the parts

Second half of commit 1. Only link targets change in other pages; no surrounding wording is
rewritten (except the one-line index descriptions). After this step, commit steps 01 + 02
together as the pure-move commit.

## Moved-anchor links (must change)

| File:line | Current target | New target |
|---|---|---|
| `modules/bank/provider-expense.md:5` | `bills.md#provider-bills` | `bills/provider-bills.md#provider-bills` |
| `modules/bank/provider-expense.md:44` | `bills.md#provider-bills` | `bills/provider-bills.md#provider-bills` |
| `modules/bank/ui.md:182` | `bills.md#provider-bills` | `bills/provider-bills.md#provider-bills` |
| `modules/bank/debt.md:38` | `bills.md#recurrence` | `bills/calendar.md#recurrence` |
| `modules/bank/debt.md:42` | `bills.md#schedule-fields` | `bills/provider-bills.md#schedule-fields` |
| `backend/routes/bank/provider-bills.md:8` | `../../../modules/bank/bills.md#provider-bills` | `../../../modules/bank/bills/provider-bills.md#provider-bills` |
| `backend/routes/bank/provider-bills.md:25` | `../../../modules/bank/bills.md#kinds` | `../../../modules/bank/bills/provider-bills.md#kinds` |
| `backend/routes/bank/accounts.md:92` | `../../../modules/bank/bills.md#schedule-fields` | `../../../modules/bank/bills/provider-bills.md#schedule-fields` |

## Anchor-less links (judgement)

- `backend/routes/bank/calendar.md:5` "the occurrence-generation rules are in [Bills](bills.md)"
  — this currently points at `routes/bank/bills.md`; retarget to
  `../../../modules/bank/bills/calendar.md` (the issue's own example), keeping the link text
  meaningful (e.g. "[Bank — Bills → Calendar]").
- Keep on the index: `modules/bank/accounts.md:101`, `transactions.md:73`, `debt.md:72`,
  `provider-expense.md:172`, `backend/routes/bank/bills.md:7`, `specs.md:74,76`.

## Navigation pages

- `docs/agents/modules/bank.md` line 26 Index table: rewrite the `bank/bills.md` row as the
  index (hybrid model, scope, ownership, owning module, edge cases) and add three rows for
  `bank/bills/provider-bills.md`, `bank/bills/payments.md`, `bank/bills/calendar.md`, one-line
  concern each.
- `docs/agents/index.md` line 24: nest `Provider bills`, `Payments`, `Calendar` under `Bills`
  (six-space indent, matching the existing nesting style).
- `docs/agents/folder-structure.md` line 86: change `bills.md` to `bills.md` (+ `bills/provider-bills.md`,
  `bills/payments.md`, `bills/calendar.md`), mirroring the `auth.md (+ auth/…)` style.

## Files to Change

- `docs/agents/modules/bank/provider-expense.md` — two link targets.
- `docs/agents/modules/bank/ui.md` — one link target.
- `docs/agents/modules/bank/debt.md` — two link targets.
- `docs/agents/backend/routes/bank/provider-bills.md` — two link targets.
- `docs/agents/backend/routes/bank/accounts.md` — one link target.
- `docs/agents/backend/routes/bank/calendar.md` — one link target (occurrence-generation rules).
- `docs/agents/modules/bank.md` — Index table rows.
- `docs/agents/index.md` — nested Bills entries.
- `docs/agents/folder-structure.md` — `modules/` row mentions the `bank/bills/` sub-pages.
