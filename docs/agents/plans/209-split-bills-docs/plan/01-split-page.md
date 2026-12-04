# Split bills.md into index plus three parts

First half of commit 1 (pure move — no wording deleted). Before editing, capture the inventory
for the PR: `grep -n '^#' docs/agents/modules/bank/bills.md`, plus the backticked identifiers
(`grep -o '`[^`]*`' … | sort -u`) and error codes (`grep -oE '[A-Z_]{4,}' … | sort -u`). Save
them in the scratchpad, not in the repo.

## Section mapping

Each part gets a `# Bank — Bills → <Part>` title, a one-line pointer back to the index
(`Part of [Bank — Bills](../bills.md).`) and moved `##` sections that keep their `##` level;
`### Kinds` and `### Payment keys` stay `###` so their anchors don't change.

| Destination | Sections (current lines) |
|---|---|
| `bills.md` (index) | Intro + Endpoints pointer (1–10), `## Scope` (12–33, incl. its Deferred paragraph), new link table to the three parts, `## Data sensitivity and ownership` (345–367), `## Owning module` (368–386), `## Edge cases` (387–398), `## Deferred` (399–411) |
| `bills/provider-bills.md` | `## Provider bills` with `### Kinds` (34–122), `## Schedule fields` (123–153), `## One-off bills` (154–181) |
| `bills/calendar.md` | `## Recurrence` (182–206), `## Occurrence shape` (207–231) |
| `bills/payments.md` | `## Paying, skipping and undoing` with `### Payment keys` (232–312), `## Validation` (313–330), `## Bill history` (331–344) |

The index link table goes right after `## Scope`, one row per part with a one-line concern
(entity / kinds / schedule fields / one-off projection; recurrence / occurrence shape / caps /
`overdue.json`; paying, skipping, undoing / payment keys / validation / bill history).

## Link rewrites while moving

Relative prefixes (parts sit one folder deeper):

- `../../backend/routes/...` → `../../../backend/routes/...` — line 38 (Provider bills) and
  line 230 (Occurrence shape, `calendar.md#calendar-envelope-and-totals`). The Endpoints
  pointer at lines 9–10 stays in the index, unchanged.
- `reconciliation.md#lock-matrix` (line 253, Paying) → `../reconciliation.md#lock-matrix`.
- `provider-expense.md#accountant-hand-off` (line ~285, Payment keys) →
  `../provider-expense.md#accountant-hand-off`.
- `../bank.md#bank-ownership-contract`, `../auth/organizations.md#roles`,
  `../../architecture/modular-pattern.md` stay in the index — unchanged.

Intra-page anchors:

- Line 5 (intro, index) `[provider bills](#provider-bills)` → `bills/provider-bills.md#provider-bills`.
- Line 16 (Scope, index) `[schedule fields](#schedule-fields)` → `bills/provider-bills.md#schedule-fields`.
- Line 44 `#kinds`, line 49 `#schedule-fields`, line 129 `#provider-bills` — stay local in
  `provider-bills.md`.
- Line 147 (Schedule fields) `[Validation](#validation)` → `payments.md#validation`.
- Line 217 (Occurrence shape) `[Recurrence](#recurrence)` — stays local in `calendar.md`.
- Line 249 (Paying) `[Payment keys](#payment-keys)` — stays local in `payments.md`.
- Re-scan each new file with `grep -n '](#' ` and resolve any other `#anchor` against that
  file's own headings; a cross-part link points straight at the part, never via the index.

No section is copied into two files.

## Files to Change

- `docs/agents/modules/bank/bills.md` — reduced to the index described above.
- `docs/agents/modules/bank/bills/provider-bills.md` — new.
- `docs/agents/modules/bank/bills/payments.md` — new.
- `docs/agents/modules/bank/bills/calendar.md` — new.
