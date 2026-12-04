# Issue: Split bills docs

## Description

Split `docs/agents/modules/bank/bills.md` (411 lines, the longest page under `docs/agents/modules/bank/`) into an index plus three parts under `docs/agents/modules/bank/bills/`: `provider-bills.md`, `payments.md` and `calendar.md`. This follows the index-plus-parts shape already applied to `docs/agents/backend/routes/bank.md` in #205 (merged). While moving, prune the two blocks that restate what the routes pages already own, and retarget every inbound link to an anchor that moves.

## Problem

`bills.md` covers the whole bill concern of the `bank` module at once: the `ProviderBill` entity and its kinds, the schedule fields, the `bills.json` one-off compatibility projection, recurrence and the occurrence shape, paying / skipping / undoing with the payment keys, validation and bill history. A reader who needs only the `bank_provider_bills` column table also loads the recurrence rules and payment keys, and the reverse.

Two blocks also repeat the routes reference that #205 created, so a change to either has to be made twice:

- The pay / skip **Check order** paragraph (in `## Paying, skipping and undoing`), also stated in `backend/routes/bank/bills.md#pay-skip-and-undo` and `backend/routes/bank/provider-bills.md`.
- The **Calendar range** bullet (in `## Validation`), also stated in `backend/routes/bank/calendar.md`.

Current heading inventory (from `grep -n '^#' docs/agents/modules/bank/bills.md`):

```text
# Bank — Bills
## Scope
## Provider bills
### Kinds
## Schedule fields
## One-off bills
## Recurrence
## Occurrence shape
## Paying, skipping and undoing
### Payment keys
## Validation
## Bill history
## Data sensitivity and ownership
## Owning module
## Edge cases
## Deferred
```

## Expected Behavior

- `docs/agents/modules/bank/bills.md` is the index. In this order it holds the hybrid-model intro with its Endpoints pointer, `## Scope`, a link table to the three parts, `## Data sensitivity and ownership`, `## Owning module`, `## Edge cases` and `## Deferred`. It holds no entity column table, no recurrence rules and no pay / skip rules.
- Three parts exist under `docs/agents/modules/bank/bills/`:

| Part | Receives |
|---|---|
| `bills/provider-bills.md` | `## Provider bills` (entity, `bank_provider_bills` column table, description uniqueness and the virtual column, the 50-bill cap) with `### Kinds` and the validation matrix, `## Schedule fields`, `## One-off bills` (the `bills.json` compatibility projection) |
| `bills/payments.md` | `## Paying, skipping and undoing` with `### Payment keys`, `## Validation`, `## Bill history` |
| `bills/calendar.md` | `## Recurrence`, `## Occurrence shape` (caps, `overdue.json`, the existing link to the routes calendar envelope) |

- Every heading, field name and error code in the original page appears in the new set, except the two pruned blocks. Each of those is replaced by exactly one line that links to the routes page that states it:
  - **Check order** paragraph → link to `../../../backend/routes/bank/bills.md#pay-skip-and-undo` (and `../../../backend/routes/bank/provider-bills.md` for the per-bill variant).
  - **Calendar range** bullet → link to `../../../backend/routes/bank/calendar.md`.
  - The rest of `## Validation` stays, because it is the module's contract: the uniform 404, the generic `422 ACCOUNT_NOT_FOUND`, `CURRENCY_MISMATCH` and the payment body.
- Anchors move with their content: `#provider-bills`, `#kinds` and `#schedule-fields` go to `bills/provider-bills.md`, `#recurrence` goes to `bills/calendar.md`, and `#payment-keys`, `#validation` and `#bill-history` go to `bills/payments.md`.
- Every inbound link to a moved anchor is retargeted to its new path. The routes files are included, but only the link target changes:
  - `docs/agents/modules/bank/provider-expense.md` (`#provider-bills`)
  - `docs/agents/modules/bank/ui.md` (`#provider-bills`)
  - `docs/agents/modules/bank/debt.md` (`#recurrence`, `#schedule-fields`)
  - `docs/agents/backend/routes/bank/provider-bills.md` (`#provider-bills`, `#kinds`)
  - `docs/agents/backend/routes/bank/accounts.md` (`#schedule-fields`)
  - Links to `bills.md` with no anchor (`accounts.md`, `transactions.md`, `debt.md`, `provider-expense.md`, `routes/bank/bills.md`, `routes/bank/calendar.md`, `specs.md`) may stay on the index. Retarget one only when the sentence clearly means a single part, for example `routes/bank/calendar.md` "occurrence-generation rules" → `bills/calendar.md`.
- `docs/agents/modules/bank.md` Index lists the bills index plus the three parts, each with a one-line concern description. `docs/agents/index.md` nests the three parts under `Bills`. `docs/agents/folder-structure.md` mentions the `bank/bills/` sub-pages.
- No relative link in the touched files points to a missing file or anchor.

## Solution

- **Start with the inventory.** Run `grep -n '^#'` plus a grep for field names and error codes (backticked identifiers, `[A-Z_]{4,}` codes) on `bills.md` before editing.
- **Two commits.** Commit 1 is a pure move: split the page, adjust heading levels and relative prefixes, and retarget inbound links. Commit 2 is the pruning and is the only commit that deletes text.
- **Heading levels.** Each moved `##` section stays `##` under the part's new `#` title. `### Kinds` and `### Payment keys` stay `###`, so their anchors are unchanged.
- **Relative prefixes.** The parts sit one level deeper than the original page:
  - `../bank.md#bank-ownership-contract` and `../auth/organizations.md#roles` stay in the index, so they are unchanged.
  - `reconciliation.md#lock-matrix` becomes `../reconciliation.md#lock-matrix`.
  - `provider-expense.md#accountant-hand-off` becomes `../provider-expense.md#accountant-hand-off`.
  - `../../backend/routes/...` becomes `../../../backend/routes/...`.
  - `../../architecture/modular-pattern.md` stays in the index under Owning module.
- **Intra-page links that now cross parts.** For example, `[Schedule fields](#schedule-fields)` in Scope becomes `bills/provider-bills.md#schedule-fields`, `[Validation](#validation)` in Schedule fields becomes `payments.md#validation`, and `[Recurrence](#recurrence)` in Occurrence shape stays local. These links point directly at the part that holds the content and never route through the index.
- **No duplication.** No section is copied into two parts. When a section serves two parts, it lives in one and the other links to it.
- **Scope.** Documentation only: no code, spec or config changes. Edits under `docs/agents/backend/routes/` are limited to link targets.

### Verification (replaces specs)

1. Paste the before and after inventories (headings, field names, error codes) in the PR. Every item survives, except the two pruned blocks, and each of those can be found as a link line.
2. Confirm every moved anchor resolves at its new path, and that no inbound link still targets `bills.md#<moved anchor>`. For example, `grep -rn 'bills.md#' docs/agents` returns only anchors that stay in the index.
3. Confirm every relative link in the touched files resolves.
4. Confirm `modules/bank.md`, `index.md` and `folder-structure.md` list the three parts.

## Benefits

- A reader loads only the stage they arrive with: the entity, paying, or the calendar.
- The check order and the calendar range are stated once, in the routes pages, so they can no longer drift.
- `modules/bank/` gets the same index-plus-parts shape as `backend/routes/bank/`.
