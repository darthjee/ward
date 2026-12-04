# Issue: Extract bank service unit spec setups

## Description

Part of #211 (reduce spec file size). Extract the duplicated setups of the bank service unit specs `account.service.spec.ts` and `transaction.service.spec.ts` into `support/`, then split both files by their existing `describe` blocks. Owner: backend agent.

Independent; can proceed in parallel with the other sub-issues.

## Problem

`backend/src/bank/tests/account.service.spec.ts` (45 KB) defines four near-identical setups — `setup()`, `setupDebt()`, `setupInvestment()`, `setupProviderExpense()` — each rebuilding `accountRepository`, a `manager` with `transaction`/`getRepository`, and `balances`; it also holds local fixtures `STORED_DEBT`, `STORED_INVESTMENT`, `STORED_PROVIDER_EXPENSE`, `DEBT_RESPONSE`. `transaction.service.spec.ts` (40 KB) has its own `setup()` rebuilding `transactionRepository`, `manager`, `accounts`, `ledgerQuery`, `billPaymentRepository`, `accountRepository`, `legRepository`, `counterpartQuery`, `writer`, `pairWriter`.

## Expected Behavior

- Every `it()` block present before the change still exists after it; the count per original file is stated in the pull request.
- No test is deleted and no assertion is relaxed.
- At most three split files per domain; over-cap axes are merged. Split axes follow existing `describe` boundaries.
- Naming: `<domain>.<axis>.spec.ts` / `<domain>.<axis>.e2e-spec.ts` / `<domain>.<axis>.integration-spec.ts`, kebab-case.
- Every relative import uses the `.js` extension (ES Modules, NodeNext).
- A fixture stays local unless used by two or more files; the change that adds the second consumer moves it to `support/`. Mutated fixtures are exported as factories, others as constants.
- Shared setup that needs a per-file override takes an options object, not a second setup function.
- No production source file changes — only `tests/` directories.
- `docker-compose run ward_tests yarn coverage`, `docker-compose run --rm ward_tests yarn test:integration` and `docker-compose run ward_tests yarn lint` are green.

## Solution

### Scope

In scope: `account.service.spec.ts` and `transaction.service.spec.ts`, their setup extraction, the split of both files, and a shared writer builder (see below). Out of scope: every other spec listed in #211 (covered by its sibling sub-issues), and any production source.

### `support/account-service-setup.ts` — one factory, per-type profiles

A single `setupAccountService(options)` replaces `setup()`, `setupDebt()`, `setupInvestment()` and `setupProviderExpense()`. It builds on `account.test-support.ts` (`buildAccount`, `NO_BILLS_SUMMARY`, `NO_RECONCILIATION`) instead of redefining accounts.

Options (all optional):

- `type`: `'regular' | 'debt' | 'investment' | 'provider_expense'`, default `'regular'`.
- `account`: `Account | null`. It defaults to `buildAccount({ type })`, with `openingBalance: 0n` for investment. `null` covers the not-found paths that `setup(null)` covers today.
- `details`: the stored details rows. They default to the type's stored fixture (see Fixtures).
- `schedule`: the schedule validator. It defaults to `NO_SCHEDULE_CHECK`, which moves into the setup module.

The four setups differ today. Those differences become an internal **per-type profile** table, not extra parameters, and every current default is kept exactly:

- **Handler set:** cumulative, as today (regular; regular+debt; regular+debt+investment; all four with `ProviderExpenseAccountHandler(NO_BILLS_SUMMARY)`). Registering all four handlers for `regular` would break `rejects a type without a handler`.
- **Details entity:** `DebtDetails`, `InvestmentDetails` or `ProviderExpenseDetails`. Provider-expense also gets the `ProviderBill` repo (`billsRepo`).
- **Locked account read:** provider-expense returns the account only on a locked `findOne` (`findOneBy` returns `null`). The other types always return it. Every locked `findOne` records its options in `accountLocks`.
- **Repository and balance defaults:** regular uses `find → []`, `currentBalances → openingBalance + 1n` and a `delete` mock, and its locked `save` returns `id: 99`. Typed accounts use `find → [account]`, `currentBalances → empty Map`, and a `save` that returns `id ?? 99`.
- **Reconciliation:** regular gets fresh `jest.fn` mocks (`hasAny`, `latestFinished`, `openStatement`). Typed accounts use `NO_RECONCILIATION`.

The return value is the union of what the four setups return today: `service`, `registry`, `accountRepository`, `balances`, `manager`, `lockedManager`, `reconciliation`, `accountLocks`, `accountSave` (aliased as `transactionalSave`), `detailsSave`, `detailsFind`, `investmentHandler`, `billsRepo`. Tests keep destructuring the same names. Only the call sites change, for example `setupDebt(acc, [row])` becomes `setupAccountService({ type: 'debt', account: acc, details: [row] })`.

### Fixtures: no separate fixtures file

`STORED_DEBT`, `STORED_INVESTMENT` and `STORED_PROVIDER_EXPENSE` are the factory's default `details`, so they live in and are exported from `support/account-service-setup.ts`. The factory and the specs both use them, which satisfies the "two or more consumers" rule. They are never mutated (tests spread them), so they are exported as constants. `DEBT_RESPONSE` has a single consumer and stays local to the spec that holds the debt `responses` block. **`bank-accounts.fixtures.ts` is dropped.**

### `support/transaction-service-setup.ts`

Move `setup()` as it stands, along with its `SetupOptions` (renamed `TransactionServiceSetupOptions`), `buildTransaction`, `buildStatement`, `row`, `createDto` and `conflictCode`, but only the helpers that more than one split file uses. The rest stay local. Its positional `(account, stored, options)` signature becomes one options object: `{ account, stored, statements }`.

### `support/build-transaction-writers.ts`

The `TransferPairWriter` + `TransactionWriter` construction (repository + the four collaborators `paymentGenerated`, `reconciliationQuery`, `registry`, `counterpartQuery`, and the pair writer passed to the writer) is duplicated in `transaction.service.spec.ts`, `support/build-transfer-pair.ts` and `transaction.writer.spec.ts`. Extract `buildTransactionWriters(transactionRepository, collaborators)` returning `{ writer, pairWriter }` and use it in all three, so the writer argument list is defined in one place.

### Split

Both files stay above ~30 KB after extraction, so both are split by existing `describe` boundaries, with at most three files each:

| New file | Existing `describe` blocks | ≈ size |
|---|---|---|
| `account.service.regular.spec.ts` | `AccountService` (list, find, create, update, archive/unarchive, masking, delete) | 17 KB |
| `account.service.scheduled.spec.ts` | `AccountService with debt accounts`, `… with provider-expense accounts` (the two types with a schedule validator) | 17 KB |
| `account.service.investment.spec.ts` | `AccountService with investment accounts` | 8 KB |
| `transaction.service.write.spec.ts` | `create`, `update`, `update under the reconciliation locks`, `delete` | 21 KB |
| `transaction.service.linked-transfer.spec.ts` | `update of a linked transfer row: amount rules`, `update of a linked transfer`, `delete of a linked transfer` | 7 KB |
| `transaction.service.ledger.spec.ts` | `ledger` | 4 KB |

The original `account.service.spec.ts` and `transaction.service.spec.ts` are removed.

### Edge cases

- `account: null` must reproduce `setup(null)`, so both `findOneBy` and the locked `findOne` resolve `null`.
- Mocks that tests inspect directly (`accountLocks`, `transactionalSave`, `lockedManager`, `manager.transaction`, `detailsFind`, `jest.spyOn` on `paymentGenerated.isPaymentGenerated` and `counterpartQuery.counterparts`) must be created fresh on every call. Nothing is module-level except immutable constants.
- `NO_RECONCILIATION` holds shared `jest.fn`s at module level. The typed profiles keep using it exactly as today, with no new assertions on it.

### Testing strategy

- Before and after the change, count `it(` / `it.each(` per original file (92 in `account.service.spec.ts` and 68 in `transaction.service.spec.ts` as of 2026-12-04) and state the old → new per-file mapping in the PR.
- No assertion is edited apart from call-site renames of the setup function.
- `yarn coverage`, `yarn test:integration` and `yarn lint` are green, and the coverage of `account.service.ts` / `transaction.service.ts` / the writers does not drop.

### Non-applicable concerns

This is a test-only change. Backward compatibility, performance, security, data sensitivity, memory footprint and caching are not affected. The owning module is `bank`, and all files stay under `backend/src/bank/tests/`.

## Benefits

- The four account-service setups and their defaults live in one options-driven factory, so a new account type needs a profile entry, not a fifth copy.
- The writer construction is defined in one place for the three specs that build it.
- Each spec file drops to 4–21 KB and is easier to read and review.
