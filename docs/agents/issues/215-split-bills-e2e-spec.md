# Issue: Split bills e2e spec

## Description

Split `backend/src/bank/tests/bills.e2e-spec.ts` (27,228 bytes, one-off bill CRUD) into three spec files along its existing `describe` boundaries — `bills.crud.e2e-spec.ts`, `bills.not-found.e2e-spec.ts`, `bills.races.e2e-spec.ts` — plus two thin support modules, `support/bills.fixtures.ts` and `support/bills.repo-queries.ts`, following the layout #214 established for `bill-payments`. The split must preserve the **executed** test-case count exactly, not just the declared `it()` titles.

Part of [#211](https://github.com/darthjee/ward/issues/211) (reduce spec file size), which lists this file among nine oversized specs. The parent issue proposes splitting files, extracting common logic, extracting factories and extracting fixtures; this issue applies the first and the fourth to the bills spec.

Sibling pattern: [#212](https://github.com/darthjee/ward/issues/212) extracted a shared e2e harness for the account-type specs and established the conventions reused here — one harness module under `support/`, and `jest.mock` kept per file with the rationale recorded. #212 stated its acceptance rule as "every `it()` block present before the change still exists after it, with the same title", which is why this issue adds the executed-case invariant: a title-level check alone does not detect a lost `describe.each` wrapper. [#214](https://github.com/darthjee/ward/issues/214) split `bill-payments.e2e-spec.ts` and introduced the `<domain>.fixtures.ts` / `<domain>.repo-queries.ts` pair this issue mirrors.

Domain documentation: [Bank](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank.md) for the module vocabulary (`bills`, `provider bills`, Personal versus organization ownership), [Backend Architecture](https://github.com/darthjee/ward/blob/main/docs/agents/architecture/backend.md) for the e2e layout, and [Contributing](https://github.com/darthjee/ward/blob/main/docs/agents/contributing.md) for the testing conventions and the refactoring guidance that limits how far the fixtures may be abstracted.

The file under change covers one-off bill CRUD, as its own header comment states: `One-off bill CRUD (bills.md, *One-off bills* and *Validation*, and the decisions of #56)`. Recurring bill CRUD lives in `provider-bills`; schedule fields live on the debt source accounts, covered by `schedule-fields.e2e-spec.ts`, and on provider bills, covered by `provider-expense-accounts.e2e-spec.ts`.

Owner: backend agent.

## Problem

`backend/src/bank/tests/bills.e2e-spec.ts` is 27,228 bytes and holds seven unrelated concerns behind a single `beforeAll` boot with a 30 s timeout. The cost is maintenance: a spec this large is hard to maintain with an LLM agent, because any single change forces the agent to load and reason over the whole file, and a small edit to one concern competes for context with six others.

This is explicitly **not** a lint fix. `backend/eslint.config.mjs` exempts the spec patterns from the line cap:

```js
{
  files: ['**/*.spec.ts', '**/*.e2e-spec.ts', '**/*.integration-spec.ts'],
  languageOptions: { globals: { ...globals.jest } },
  rules: {
    // Test doubles/fixtures legitimately grow past the source file limit.
    'max-lines': 'off',
  },
}
```

The project-wide 300-line cap in `AGENTS.md` therefore does not apply to this file, and the change must not be justified as fixing a broken rule. It is also not the largest offender: within `backend/src/bank/tests` it ranks fifth by size, behind `account.service.spec.ts` (45,502), `transaction.service.spec.ts` (39,720) and `provider-expense-accounts.e2e-spec.ts` (32,383). (`bill-payments.e2e-spec.ts`, which was larger, has since been split by #214.)

The constants this spec declares at module scope (`CONTEXTS`, `uniqueName`, `ACCOUNT_NOT_FOUND`) already have a home in `support/` since #214, so the split reuses them rather than declaring them a third time.

### The primary risk: silent loss of executed cases

This is the most important constraint in this issue, and the easiest thing to get wrong without noticing.

Almost every block in the file sits inside `describe.each(CONTEXTS)`, where `CONTEXTS` has two entries, Personal (`null`) and organization (`ALICE_ORG`). Jest therefore runs each nested case **twice today**, once per context. The split removes the enclosing `describe` file by file, so the wrapper has to be recreated in each new file. If an implementer copies the block bodies into the new files without recreating `describe.each(CONTEXTS)`, then:

- every `it()` title still exists;
- the rule "no test is deleted" appears to be satisfied;
- the executed case count silently **halves**.

The acceptance rules of the sibling issue are phrased in terms of blocks present, not cases executed, so this regression would pass review. That is why the invariant below is stated in terms of executed cases and why the inventory table exists.

#### Current structure, exactly

```
describe('one-off bills (e2e)')
├── describe.each(CONTEXTS)('in the %s context')      <- runs 2x
│   ├── describe('create and show')                   <- runs 2x
│   ├── describe('list')                              <- runs 2x
│   ├── describe('update')                            <- runs 2x
│   ├── describe('delete')                            <- runs 2x
│   ├── describe('recurring provider bills stay out…') <- runs 2x
│   ├── describe('races past the pre-checks…')        <- runs 2x
│   └── it('hides the bills of an archived provider…') <- ORPHAN, direct child of the each, runs 2x
└── describe('path ids')                              <- OUTSIDE the each, runs 1x
    └── describe.each(ROUTES) x it.each(NOT_FOUND_CASES) = 3 x 9 = 27 executed cases
```

Two facts that are easy to misread and that the split must preserve:

1. The archived-provider test is **not** at the top level. It is a direct child of the `describe.each(CONTEXTS)` callback, positioned after the `races` describe closes and before the `each` callback closes. It runs twice.
2. `describe('path ids')` **is** at the top level, a sibling of the `each`, so its 27 executed cases are unaffected by `CONTEXTS`.

#### Target structure

| Target file | Wrapper it must recreate | Blocks inside | Executed multiplier |
|---|---|---|---|
| `bills.crud.e2e-spec.ts` | `describe.each(CONTEXTS)('in the %s context')` | `create and show`, `list`, `update`, `delete` | x2 |
| `bills.not-found.e2e-spec.ts` | `describe.each(CONTEXTS)('in the %s context')` around two blocks, plus a top-level `describe('path ids')` outside it | `recurring provider bills stay out of the one-off contract`, the orphan archived-provider `it` (x2); `path ids` (x1) | x2 and x1 |
| `bills.races.e2e-spec.ts` | `describe.each(CONTEXTS)('in the %s context')` | `races past the pre-checks (payment read under the bill row lock)` | x2 |

`bills.not-found.e2e-spec.ts` is the only file that mixes both multipliers, so it is the one most likely to be flattened by mistake.

### Current behaviour (reference)

| Location | Behaviour today |
|---|---|
| [bills.e2e-spec.ts](https://github.com/darthjee/ward/blob/main/backend/src/bank/tests/bills.e2e-spec.ts) | One top-level `describe`, one `beforeAll` boot (`buildBankTestApp()`, 30,000 ms) and one `afterAll` close |
| same, module scope | Three `jest.mock` calls: `../ledger.query.js`, `../account-balances.query.js`, `../provider-bills-summary.query.js`, each aliased to a file under `./support/` |
| same, module scope | `ACCOUNT_NOT_FOUND`, `CURRENCY_MISMATCH`, `CONTEXTS`, `uniqueName`; inside the outer describe, the local helpers `provider`, `regular`, `post`, `billPath`, `setup`, `createBill`, `addPayment` (closing over `app`/`repos`) |
| same, `describe.each(CONTEXTS)` | Every nested case runs twice, once for Personal (`null`) and once for organization (`ALICE_ORG`) |
| same, `describe('create and show')` | 201 response shape with no owner fields, past due date and JPY amounts, an `it.each` of 12 invalid-body cases answering 400, the 255-code-point and amount-bound acceptance, one generic 422 (`ACCOUNT_NOT_FOUND`) for invalid account ids, `422 CURRENCY_MISMATCH`, and the `x-cache-invalidate` write check |
| same, `describe('list')` | Newest due date then newest id, pagination at 50 per page with 400 for an invalid `page`, empty list (never 404) for unknown/foreign/non-provider filters, `x-cache-allow` header, no owner keys |
| same, `describe('update')` | Field edits and clearing, currency mismatch on provider change, provider move, `409 ACCOUNT_ARCHIVED`, the one-off versus recurring boundary (including an inline `for (const field of [{ kind: 'recurring' }, …, { due_day: 3 }, …, { show_in_calendar: true }])` loop that POSTs each and expects 400), `kind: one_off` sharing with `provider-bills`, foreign-account 422 and `409 BILL_PAID`, skip moved with provider and due date, 400 for invalid fields |
| same, `describe('delete')` | Hard delete 204 with `cache-control: no-store`, delete together with its payment row, `409 BILL_PAID` keeping the bill |
| same, `describe('recurring provider bills stay out of the one-off contract')` | `seedRecurring` helper (writes `repos.bills` and `repos.billPayments` directly), list showing one-offs only, `it.each([['kind', 'recurring'], ['due_day', 5], …, ['show_in_calendar', false]])` of 6 recurring-only fields rejected with 400 on POST and PATCH, uniform 404 on GET/PATCH/DELETE of a recurring id, 404 on the one-off payment route |
| same, `describe('races past the pre-checks (payment read under the bill row lock)')` | Three cases driven by `beforeNextTransaction` (two of them calling `addPayment`), asserting `pessimistic_write` on `repos.bills.locks`. These are the only `repos.bills.locks` reads in the file |
| same, `it('hides the bills of an archived provider (404, and absent from the list)')` | **Direct child of the `describe.each(CONTEXTS)` callback**, not of the outer describe. Archives the provider through the API, asserts uniform 404 and absence from the list, and runs twice |
| same, `describe('path ids')` | **Sibling of the `each`**, so it runs once. `describe.each` over `GET`/`PATCH`/`DELETE` times `it.each(NOT_FOUND_CASES)` (9 cases) = 27 executed cases, using `createOwnerFixtures` in its own `beforeAll` |
| [support/build-bank-test-app.ts](https://github.com/darthjee/ward/blob/main/backend/src/bank/tests/support/build-bank-test-app.ts) | Exports `ALICE`, `BOB`, `ADMIN`, `ALICE_ORG`, `BOB_ORG`, `base`, `send`, `createAccount`, `NOT_FOUND_BODY`, `withoutTimestamp`, `beforeNextTransaction`, `buildBankTestApp` and the `BankTestApp` interface |
| [support/owner-matrix.ts](https://github.com/darthjee/ward/blob/main/backend/src/bank/tests/support/owner-matrix.ts) | Exports `UNIFORM_404`, `UNIFORM_403`, `ORG_MEMBERS`, `seedOrgRoles`, `OwnerFixtures`, `MatrixCase`, `NOT_FOUND_CASES`, `createOwnerFixtures`, `ownerKeysIn` |
| [support/bill-payments.fixtures.ts](https://github.com/darthjee/ward/blob/main/backend/src/bank/tests/support/bill-payments.fixtures.ts) | Added by #214. Exports `ACCOUNT_NOT_FOUND` and `uniqueName`, re-exports `CONTEXTS` and `Body` from `reconciliation-e2e.ts`, and exports `provider`/`regular`/`createBill` builders that take `app`. Their inputs differ from the bills spec's local helpers of the same names |
| [support/bill-payments.repo-queries.ts](https://github.com/darthjee/ward/blob/main/backend/src/bank/tests/support/bill-payments.repo-queries.ts) | Added by #214. In-memory repo readers that take `repos` explicitly, so the builders in `*.fixtures.ts` stay free of it |
| [support/reconciliation-e2e.ts](https://github.com/darthjee/ward/blob/main/backend/src/bank/tests/support/reconciliation-e2e.ts) | Exports `CONTEXTS` and `Body` |

## Expected Behavior

- Every `it()` and `it.each()` block that exists in `bills.e2e-spec.ts` before the change exists after it, with the same title, in exactly one of the three files.
- **The number of executed cases is identical before and after the change, per context.** This is the load-bearing guarantee: because `describe.each(CONTEXTS)` doubles every nested case, a split that recreates the blocks but drops the wrapper halves the suite while keeping every title. The PR must report the executed count, not only the declared count.
- **Each of the three files declares exactly the wrappers shown in the target structure table**, with `path ids` outside the wrapper in `not-found`.
- No test is deleted, no assertion is relaxed, no test input changes, and no new test is added. In particular, the two recurring-only-field lists keep their current shape and values at their current sites.
- `bills.e2e-spec.ts` no longer exists.
- No new declaration of `CONTEXTS`, `uniqueName` or `ACCOUNT_NOT_FOUND` is added anywhere in `backend/src/`. The split files and `bills.fixtures.ts` reach the existing ones.
- `CURRENCY_MISMATCH` is declared exactly once, locally in `bills.crud.e2e-spec.ts` (its only consumer).
- The only files that change are the removed `bills.e2e-spec.ts`, the three new specs and the two new `support/bills.*` modules. No existing support module and no other spec is modified.
- `docker-compose run ward_tests yarn coverage`, `docker-compose run --rm ward_tests yarn test:integration` and `docker-compose run ward_tests yarn lint` are green.

### Testing

No test is authored, added or removed. The verification is equivalence, and the executed-case count is the part that matters:

- Declared blocks, before: `grep -c "^\s*it(\|^\s*it\.each(" backend/src/bank/tests/bills.e2e-spec.ts`. Run the same command per new file after the change and sum. The PR reports the total.
- Declared titles, before and after: `grep -oP "(?<=it\(')[^']+" backend/src/bank/tests/bills*.e2e-spec.ts | sort | uniq -c`. The two sorted lists must match entry for entry. (`-P` needs GNU grep, so run it inside the `ward_tests` container, not on the macOS host.)
- **Executed cases, before and after**: the reliable source is the Jest run itself, `docker-compose run ward_tests yarn coverage`, comparing the number of passing tests reported for the bills specs before and after the change. The expected arithmetic is that every block inside a `each` contributes twice and the `path ids` matrix contributes 27 once; any total that comes out at half of the previous figure means a wrapper was lost, and any total that comes out at 27 more than expected means `path ids` was moved inside a wrapper.
- `docker-compose run ward_tests yarn lint` must stay green; the specs are exempt from `max-lines`, so the split cannot regress that rule in either direction.
- `docker-compose run --rm ward_tests yarn test:integration` is unaffected but is part of the required green set.

## Solution

Three split files plus two shared support modules, all under `backend/src/bank/tests/`. They follow the layout #214 established for `bill-payments`: builders in `*.fixtures.ts`, and in-memory repo access in `*.repo-queries.ts`.

```
bills.crud.e2e-spec.ts
bills.not-found.e2e-spec.ts
bills.races.e2e-spec.ts
support/bills.fixtures.ts
support/bills.repo-queries.ts
```

`support/bills.fixtures.ts` reuses the constants that already exist instead of declaring them again, and holds the bills-specific builders as free functions that take `app` first, as `support/bill-payments.fixtures.ts` does:

```ts
// backend/src/bank/tests/support/bills.fixtures.ts
export type { Body } from './reconciliation-e2e.js';
export { ACCOUNT_NOT_FOUND, CONTEXTS, uniqueName } from './bill-payments.fixtures.js';

export const DUE_DATE = '2026-03-10';
export const PAID_AMOUNT = 15050n;

export const provider = (app: INestApplication, orgId: number | null, fields: Body = {}, user = ALICE) => ...;
export const regular = (app: INestApplication, orgId: number | null, fields: Body = {}, user = ALICE) => ...;
export const post = (app: INestApplication, orgId: number | null, body: Body, user = ALICE) => ...;
export const billPath = (orgId: number | null, id: number | string) => ...;
export const setup = (app: INestApplication, orgId: number | null) => ...;
export const createBill = (app: INestApplication, orgId: number | null, fields: Body = {}) => ...;
```

```ts
// backend/src/bank/tests/support/bills.repo-queries.ts
export const addPayment = (repos: InMemoryBankRepos, sourceAccountId: number, billId: number, status: 'paid' | 'skipped') => ...;
```

### Semantics

1. The builders are free functions taking `app` (and `addPayment` takes `repos`) as their first argument. Each spec builds `app` and `repos` in its own `beforeAll` and passes them in. This is the shape #214 used, so there is no `billsApi` factory and no closure over a per-file `app`.
2. **`bills.crud.e2e-spec.ts` recreates `describe.each(CONTEXTS)('in the %s context')` as its own wrapper** and places `create and show`, `list`, `update` and `delete` inside it. It does not inherit the wrapper from anywhere, because each file is a separate Jest module.
3. **`bills.not-found.e2e-spec.ts` recreates `describe.each(CONTEXTS)` as one wrapper and places two things inside it**: the whole `recurring provider bills stay out of the one-off contract` describe and the orphan archived-provider `it`. **It then declares `describe('path ids')` as a sibling of that wrapper, outside it**, so the matrix keeps running once instead of twice.
4. **`bills.races.e2e-spec.ts` recreates `describe.each(CONTEXTS)`** and places the single `races past the pre-checks` describe inside it.
5. The files are grouped by the uniform-404 assertion: the recurring-id contract, the archived provider and the `path ids` matrix all assert the same error body and the same owner-scoping rules. The `each` boundary, however, is data rather than grouping, and must be reproduced exactly as it is today.
6. Each of the three files keeps its own three `jest.mock` declarations. They are not moved into a support module; see Design decisions.
7. **The bills support modules hold only what two or more of the three files use. Anything used by a single file stays local to it.** This applies to `CURRENCY_MISMATCH` (only `crud`), `seedRecurring` (only `not-found`), and the two recurring-only-field lists (one in `crud`'s `update`, one in `not-found`'s recurring describe).
8. **`ACCOUNT_NOT_FOUND`, `CONTEXTS` and `uniqueName` are re-exported, not redeclared.** `support/bill-payments.fixtures.ts` (from #214) is already the bank e2e home of these values, and itself re-exports `CONTEXTS` from `support/reconciliation-e2e.ts`. A third declaration would add a duplicate instead of removing one. `CURRENCY_MISMATCH` has no support home yet and only one consumer, so it moves from module scope of the old spec to module scope of `bills.crud.e2e-spec.ts`, unchanged.
9. **The bills builders are not merged with the `bill-payments` builders that have the same names.** `bill-payments.fixtures.ts` already exports `provider`, `regular` and `createBill`, but with different inputs: its `provider` seeds a recurring bill and names the account `Vivo`, its `regular` sets `opening_date`, and its `createBill` takes explicit provider/paying ids. Reusing them would change the input of every bills test. `bills.fixtures.ts` therefore does not re-export those names, so the imports cannot collide.

### Fixture ownership

| Symbol | Where it lives after the change | Consumers |
|---|---|---|
| `CONTEXTS` | unchanged (`support/reconciliation-e2e.ts`, via `support/bill-payments.fixtures.ts`), re-exported by `support/bills.fixtures.ts` | all three split files |
| `uniqueName`, `ACCOUNT_NOT_FOUND` | unchanged (`support/bill-payments.fixtures.ts`), re-exported by `support/bills.fixtures.ts` | `uniqueName`: the `provider`/`regular` builders and `crud` (the debt account in the generic 422 case); `ACCOUNT_NOT_FOUND`: `crud` |
| `provider`, `billPath`, `createBill` | `support/bills.fixtures.ts` | all three split files |
| `regular`, `post`, `setup` | `support/bills.fixtures.ts` | `crud` and `not-found` (and `createBill` internally) |
| `DUE_DATE`, `PAID_AMOUNT` | `support/bills.fixtures.ts` | `setup` (in `bills.fixtures.ts`) and `addPayment` (in `bills.repo-queries.ts`) |
| `addPayment` | `support/bills.repo-queries.ts` | `crud` (`update` skip test, `delete`) and `races` |
| `CURRENCY_MISMATCH` | local const in `bills.crud.e2e-spec.ts` | `crud` only |
| the `update` recurring-field loop list (`{ due_day: 3 }`, `{ show_in_calendar: true }`, …) | inline literal at its current site in `bills.crud.e2e-spec.ts` | `crud` only |
| the recurring describe `it.each` table (`['due_day', 5]`, `['show_in_calendar', false]`, …) | inline literal at its current site in `bills.not-found.e2e-spec.ts` | `not-found` only |
| `seedRecurring`, the two account-id lists in the generic 422 case, `ROUTES` | the file that uses them, unchanged | one file each |

### Out of scope

- **Removing the other local copies of `CONTEXTS`, `uniqueName` and the error bodies.** Nine bank e2e specs still declare `CONTEXTS` locally (`accountant`, `calendar`, `debt-accounts`, `investment-accounts`, `provider-bills`, `provider-expense-accounts`, `schedule-fields`, `transfers`, plus `bills` itself). `schedule-fields` also declares both error bodies. Deduplicating them is a cross-spec concern tracked in [#221](https://github.com/darthjee/ward/issues/221) under #211, not part of the bills split. This issue changes none of those specs.
- **Renaming or moving `CONTEXTS` out of `reconciliation-e2e.ts` / `bill-payments.fixtures.ts`.** That belongs with the consolidation above.
- **Promoting `CURRENCY_MISMATCH` to a support module.** With one consumer it stays local; #221 is where a shared home for the error bodies would be decided.

### Design decisions

| Decision | Choice | Rationale |
|---|---|---|
| Axis names | `crud`, `not-found`, `races` | These follow the `describe` boundaries that exist in the file. `calendar` and `validation` were dropped: the file contains no calendar listing, calendar view or shift computation, only schedule fields rejected with 400, and validation is spread across three describes with no boundary of its own. |
| Number of files | Three | Matches the cap of three split files per domain already used by #212 and keeps the axes honest instead of manufacturing a fourth. |
| Wrapper duplication | `describe.each(CONTEXTS)` is recreated in all three files, not shared | The wrapper is Jest structure, not a value. A shared helper cannot wrap another file's `describe` blocks, so the wrapper has to be literal in each module. This is the single largest correctness risk of the change. |
| Where the orphan archived-provider test goes | `not-found`, still inside a recreated `each` | It asserts the uniform 404 plus absence from the list, the same contract as that file's other cases, so it belongs with them. It must stay inside the wrapper because it runs twice today. |
| Where `path ids` goes | `not-found`, but outside the recreated `each` | It was already outside the original `each` and runs once. Moving it inside the wrapper would double 27 cases to 54, which is a silent expansion rather than a loss, and equally a change in coverage. |
| Recurring-field rejection lists | Stay inline at their two sites, not extracted | Each list has a single consumer (rule 7), and the two differ in shape and values: the `update` site loops over objects (`{ due_day: 3 }`, `{ show_in_calendar: true }`) and only POSTs, while the recurring describe runs `it.each` over tuples (`['due_day', 5]`, `['show_in_calendar', false]`) on POST and PATCH. Extracting or unifying them would change one test's shape or input for no deduplication gain. |
| `CURRENCY_MISMATCH` placement | Local const in `bills.crud.e2e-spec.ts` | Single consumer (rule 7). A shared home for error bodies is #221's concern. |
| `jest.mock` placement | Repeated in each of the three files | Carried over from #212, which rejected a shared mock helper: the mock sets are not uniform across the bank e2e specs, `@swc/jest` hoists `jest.mock` only within the calling file, and a side-effect module would break silently on an import reorder. |
| Support file names | `bills.fixtures.ts` and `bills.repo-queries.ts` (dotted) | Mirrors the sibling pair #214 added (`bill-payments.fixtures.ts`, `bill-payments.repo-queries.ts`): `<domain>.<role>.ts`. The kebab-case names elsewhere in `support/` (`build-bank-test-app.ts`, `owner-matrix.ts`) are single-purpose modules, not per-domain fixture pairs. |
| Shared constants | Re-export `CONTEXTS`, `uniqueName` and `ACCOUNT_NOT_FOUND` from `bill-payments.fixtures.ts` | These values already have a support home. Declaring them again would add a duplicate, and consolidating every copy across the bank specs is out of scope. |
| Same-named builders | Keep the bills `provider`/`regular`/`createBill`, do not reuse the bill-payments ones | Those have different inputs, so reusing them would change every bills test's input. |
| Fixture extraction timing | Same PR as the split | The rule is that a fixture moves to `support/` when the second consumer appears. Multiple consumers appear with the split. |
| Helper shape | Free functions taking `app` (builders) or `repos` (`addPayment`) as the first argument, with no `billsApi` factory | This is the shape #214 used for the bill-payments split, which is the closest and most recent precedent. A factory closing over `app` would be a second style for the same kind of helper. |

### Edge cases (pinned)

- `bills.not-found.e2e-spec.ts` needs `repos` for `seedRecurring` and for the "lists one-offs only" test (both write `repos.bills` / `repos.billPayments` directly), and the full `createOwnerFixtures` matrix for `path ids`, so it destructures both `app` and `repos` from `buildBankTestApp()`. The archived-provider case itself uses only the API. `bills.races.e2e-spec.ts` needs `repos` for the lock assertions and for `addPayment`. `bills.crud.e2e-spec.ts` needs `repos` for `addPayment` and the `repos.billPayments` / `repos.bills` assertions in `update` and `delete`.
- The `path ids` matrix depends on `createOwnerFixtures(app)` running in a `beforeAll` ordered after the app exists. That ordering must be preserved inside `bills.not-found.e2e-spec.ts`, and that `beforeAll` must sit inside `describe('path ids')`, outside the recreated `each`, so the fixtures are built once, not once per context.
- `addPayment` is hard-wired to `dueDate: '2026-03-10'` and `amount: 15050n`, matching the `setup()` body. When moved to the shared modules these become the named constants `DUE_DATE` and `PAID_AMOUNT` (imported by `bills.repo-queries.ts` from `bills.fixtures.ts`) so that the coupling between the two is visible rather than implied. `paidOn` keeps using the same date.
- `uniqueName` stays non-deterministic. Making it a counter would change generated account names and could alter name-uniqueness assertions elsewhere; that is out of scope.
- The 51-record pagination test in `list` creates accounts through the API. It now shares its app instance with fewer other records, because each file boots its own app, but its assertions are unchanged.
- `bills.races.e2e-spec.ts` asserts on `repos.bills.locks` by comparing a length captured before the request with the slice after it. With the block alone in its own file, the lock log may start empty in that app instance, so the capture-before-slice-after pattern must be reproduced literally rather than simplified to an absolute count.

### Implementation notes

- The two recurring-only-field lists are moved verbatim with the block that contains them; neither is renamed, extracted, reshaped or merged with the other.
- The import block of each split file follows the existing `import/order` rule: types from `@nestjs/common`, then `./support/*.js` alphabetised, then `../entities/*.js`. Every relative import keeps its `.js` extension, as NodeNext requires.
- `docs/agents/contributing.md` asks for tests to be refactored only when there is excessive duplication and warns against abstractions that obscure what is being tested. The bills support modules are deliberately thin: they keep the helpers the spec already uses with the same names and add no route DSL for `GET` calls with query strings, where the URL is part of the assertion.
- The assertions on `x-cache-allow`, `x-skip-cache` and `x-cache-invalidate` stay next to the requests that produce them.
- Nothing under `backend/src/bank/` outside `tests/` is modified. The spec imports `../entities/bill-payment.entity.js` to construct `BillPayment` rows in both `addPayment` and `seedRecurring`; `addPayment`'s use moves to `support/bills.repo-queries.ts`, and `bills.not-found.e2e-spec.ts` keeps its own import for `seedRecurring`.
