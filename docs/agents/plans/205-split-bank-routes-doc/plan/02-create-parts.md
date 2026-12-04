# Create the seven part files

Create `docs/agents/backend/routes/bank/` and move each controller section of `bank.md` into its
part, verbatim. Current section map (re-grep `^#` to confirm):

| Part | Sections moved (current lines approx.) |
|---|---|
| `accounts.md` | `## Account response` (89), `## Accounts` (116) with `### Debt object`, `### Investment object`, `### Provider-expense object` |
| `transactions.md` | `## Transactions` (269) with `### Ledger envelope and pagination` |
| `accountant.md` | `## Accountant hand-off` (334) with `### Preview`, `### Mark sent / unsent` |
| `calendar.md` | from `## Bills and calendar` (401): the `calendar.json` and `calendar/overdue.json` table rows, `### Calendar envelope and totals` |
| `bills.md` | rest of `## Bills and calendar`: intro paragraph, every other table row, the account-level / one-off compatibility paragraph, `### Bills`, `### Pay, skip and undo`, `### Bill history` |
| `provider-bills.md` | `## Provider bills` (645) with `### Error codes`, `### Caching` |
| `reconciliations.md` | `## Reconciliations` (527) with `### Reconciliation check order`, `### Reconciliation error codes`, `### Reconciliation caching`; then `## Reconciliation locks on existing routes` (604) |

Part shape (per the issue):

- H1 `# Routes — Bank → <old section title>` (`Accounts`, `Transactions`, `Accountant hand-off`,
  `Calendar`, `Bills`, `Provider bills`, `Reconciliations`), then a one-line back-link
  `[Routes — Bank](../bank.md)` for base paths, shared rules and minimum role.
- The old `##` body becomes the part body; its `###` subsections become `##` (anchor names are
  unchanged since they derive from heading text).
- `accounts.md`: `## Account response` first, then the Accounts body (intro + routes table),
  then `## Debt object`, `## Investment object`, `## Provider-expense object`.
- `reconciliations.md`: the Reconciliations body and its subsections, then
  `## Reconciliation locks on existing routes`.
- `calendar.md`: after the back-link, a one-line lead naming `CalendarController` /
  `CalendarService` and linking `bills.md` for the occurrence-generation rules; then the route
  table (same header row) with the two calendar rows; then `## Calendar envelope and totals`.
- `bills.md`: the shared intro paragraph moves here unchanged (it still names
  `CalendarController`; that is allowed by the pure-move rule), then the table with the same
  header row and the remaining rows in their original order.

Link rewrites inside the moved text (the only edits allowed besides heading levels):

- Relative links out of the folder gain one `../`: `../../modules/...` → `../../../modules/...`
  (lines ~150, 176, 209, 240, 337, 405, 530, 650, 667).
- Same-part anchors stay as-is (`#debt-object`, `#investment-object`,
  `#provider-expense-object` in `accounts.md`; `#reconciliation-locks-on-existing-routes`
  inside `reconciliations.md` if any).
- A link to the anchor of what is now the part's own H1 points at the file itself:
  `[Transactions](#transactions)` inside `transactions.md` (~318) → `(transactions.md)`.
- Cross-part references:
  - `#reconciliation-locks-on-existing-routes` from accounts (~114), transactions (~324),
    bills (~505) → `reconciliations.md#reconciliation-locks-on-existing-routes`.
  - `#provider-bills` from accounts (~251) and bills (~429, ~511) → `provider-bills.md`.
  - `#accountant-hand-off` from accounts (~267) and transactions (~296) → `accountant.md`.
  - `#bill-history` (~681) and `#pay-skip-and-undo` (~683) inside provider-bills →
    `bills.md#bill-history` / `bills.md#pay-skip-and-undo`.
- Cross-cutting references: `[minimum role](#minimum-role)` inside provider-bills (~700) →
  `../bank.md#minimum-role`.

Do not touch any other text. Do not merge anything from `docs/agents/modules/bank/`.

## Files to Change

- `docs/agents/backend/routes/bank/accounts.md` — new
- `docs/agents/backend/routes/bank/transactions.md` — new
- `docs/agents/backend/routes/bank/accountant.md` — new
- `docs/agents/backend/routes/bank/calendar.md` — new
- `docs/agents/backend/routes/bank/bills.md` — new
- `docs/agents/backend/routes/bank/provider-bills.md` — new
- `docs/agents/backend/routes/bank/reconciliations.md` — new
