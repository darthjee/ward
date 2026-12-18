# Issue: Move Bank integration specs to backend/tests/bank concern folders

## Description

Spun off from #299. `backend/tests/database/integration/` mixes specs about the schema and migrations with 13 specs that exercise real Bank queries and services. Under the placement rule in `docs/agents/contributing.md`, the latter belong in `backend/tests/bank/<concern>/`, as Auth already does with its integration specs in `backend/tests/auth/sessions/`.

## Solution

Move these `*.integration-spec.ts` files from `backend/tests/database/integration/`:

| Target in `backend/tests/bank/` | Specs |
|---|---|
| `accountant/` | `accountant-charges` |
| `bills/` | `bill-payments.races`, `bill-payments.writes` |
| `calendar/` | `bills-calendar` |
| `provider-bills/` | `provider-bills`, `provider-bills-summary` |
| `reconciliations/` | `reconciliation.balances`, `reconciliation.query` |
| `transactions/` | `ledger`, `payment-generated` |
| `transfer-links/` | `transfer-links` |
| `transfers/` | `transfer-counterpart`, `transfer-pair` |

- Move the helpers used only by these specs, `bill-payments-setup.ts` and `reconciliation-seed.ts`, from `backend/tests/database/integration/support/` to `backend/tests/bank/support/`.
- Keep everything else in `backend/tests/database/integration/`: the shared harness (`test-data-source.ts`, `schema-inspection.ts`, `support/migrated-data-source.ts`), which the moved specs import from there as the Auth specs do, and the helpers used only by the schema specs (`support/bank-seed.ts`, `support/account-details-table.behavior.ts`).
- Keep all file names. Put each spec directly in its concern folder, without a per-source-file folder (see [Relation to #344](#relation-to-344)).
- Update the relative imports. The specs stay at the same depth, so their `src/` imports do not change; only the harness and helper imports do, plus the `src/` imports inside the two moved helpers, which end up one level shallower. ESLint's alphabetized `import/order` then requires the harness imports to come after the `src/` ones, as in the Auth integration specs, so reordering import lines is expected.

### Placement

Each spec goes to the concern of the source file it primarily tests, even when it also builds services from other concerns:

- `reconciliation.balances` tests the cleared balance, ticked sum and reconciliation state, so it goes to `reconciliations/`, although it also reads through the ledger and account balance queries.
- `bill-payments.races` and `bill-payments.writes` test `bill-payment.writer.ts`, so they go to `bills/`, although the races also use the provider-bill services.
- `ledger` tests `ledger.query.ts`, so it goes to `transactions/`.

### Documentation

- `docs/agents/modules/bank.md`, Tests section: state that the MySQL-backed integration specs live in the concern folders, use the shared harness in `tests/database/integration/`, and keep their Bank-only helpers in `support/`.
- `docs/agents/contributing.md`, "Transitional state" note: remove only the clause about the Bank integration specs. The clause about #344 stays.
- `docs/agents/architecture/backend.md`, "Integration specs": the harness paths stay correct. Add that a module's own integration specs go in `tests/<module>/<concern>/`, and only schema and migration ones stay in `tests/database/integration/`.

## Relation to #344

`docs/agents/contributing.md` asks for a folder per source file when that file has two or more specs, counting integration specs. #344 applies this to `auth`, `bank` and `core`.

This issue lands first and creates no such folders, so each issue does one kind of move. #344 then groups the specs, including the source files that reach two specs because of this move:

- `bank/accountant/accountant-charges.query`
- `bank/provider-bills/provider-bills-summary.query`
- `bank/reconciliations/reconciliation-balance`
- `bank/transactions/ledger.query`
- `bank/transactions/payment-generated.query`
- `bank/transfers/transfer-counterpart.query`

## Alternatives considered

- **Create the per-source-file folders here:** rejected, as it would split the work of #344 across two issues.
- **Move the shared harness too:** rejected, as the schema, Auth and Bank specs all use it.
- **Merge the two helpers into existing Bank fixtures:** rejected, as it would change code in what should be a pure move.

## Out of scope

- The 16 schema and migration integration specs, which stay in `backend/tests/database/integration/`.
- Jest config: `jest.integration.config.mjs` already matches `tests/**/*.integration-spec.ts`.
- Any change under `backend/src/` or to behavior.
- Per-source-file folders, which belong to #344.
- Renaming specs or removing duplication between helpers.

## Acceptance criteria

- The unit and integration suites pass with the same spec-file and test counts as before. Record both counts on `main` before the move and compare them after it.
- `backend/tests/database/integration/` holds exactly 16 `*.integration-spec.ts` files, and 13 are under `backend/tests/bank/`.
- No import or doc still points to an old path.
- Lint and typecheck pass.
- The diff contains only renames (made with `git mv`, so history is kept), import-path updates (including the import reordering that lint requires) and documentation.
