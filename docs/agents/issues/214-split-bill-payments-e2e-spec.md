# Split bill-payments e2e spec

## Problem

`backend/src/bank/tests/bill-payments.e2e-spec.ts` is the largest spec in the backend: 831 lines, 45,855 bytes. It wraps its suite in `describe.each(CONTEXTS)` over two contexts (Personal and organization), declares every builder, path builder, request wrapper and assertion helper as a local `const` inside the top-level `describe`, and covers payment, undo, per-provider bills, bill history, row-lock races and the owner-context matrix in a single file.

Two consequences:

1. Reading the file to find one behaviour means scanning pay, undo, per-provider bills, bill history, the row-lock races and the owner-context matrix in one pass.
2. Every local builder closes over `app` and `repos`, so a second spec file cannot reuse any of them.

This issue is a pure refactor. No route, DTO, service, entity or behaviour changes.

### Correction to the parent issue

[#211](https://github.com/darthjee/ward/issues/211) describes this file as covering "request logging, plus a second top-level `describe` for the logging app", and plans a `bill-payments.logging.e2e-spec.ts`. **The file has no logging block.** It contains no mention of logging, and `git log -S WARD_LOG_LEVEL` shows the debug-level app only ever lived in `support/account-type-e2e.ts` (added by #212). The second top-level describe is `owner contexts`. So this issue creates no logging spec and does not move `describeRequestLogging`.

## Current behaviour (reference)

Line ranges refer to the file at commit `7fa1fe5`.

| Location | Lines | Behaviour today |
| --- | --- | --- |
| module scope | 1–37 | Imports, six `jest.mock` lines, local `type Body`, `ACCOUNT_NOT_FOUND`, `CONTEXTS`, `uniqueName`. |
| top-level helpers (close over `app` / `repos`) | 38–113 | `regular`, `debt`, `provider`, `occurrencePath`, `billPaymentPath`, `pay`, `undo`, `perBillPath`, `payBill`, `undoBill`, `recurringOf`, `billOf`, `addRecurring`, `paid`, `createBill`, `ledgerOf`, `calendarRow`, `archive`, `unarchive`, `beforeAll`/`afterAll`. |
| `describe('pay')` | 116–317 | ~200 lines |
| `describe('races past the pre-checks …')` | 318–371 | ~55 lines; local `archiveNow`; uses `beforeNextTransaction` and `repos` directly. |
| `describe('undo')` + nested `archived accounts` | 372–486 | ~115 lines |
| `describe('per provider bill')` | 487–618 | ~130 lines |
| `describe('bill history')` | 619–754 | ~135 lines; local `history(accountId, query)` closing over `orgId`. |
| `describe('owner contexts')` (second top-level) | 755–831 | ~75 lines; seeds a debt and a bill per owner, asserts a local `CASES` table over 8 routes. |
| [support/reconciliation-e2e.ts](https://github.com/darthjee/ward/blob/main/backend/src/bank/tests/support/reconciliation-e2e.ts) | — | Already exports `Body` and an identical `CONTEXTS`. |
| [support/build-bank-test-app.ts](https://github.com/darthjee/ward/blob/main/backend/src/bank/tests/support/build-bank-test-app.ts) | — | `ALICE`, `BOB`, `ADMIN`, `ALICE_ORG`, `BOB_ORG`, `send`, `base`, `createAccount`, `NOT_FOUND_BODY`, `withoutTimestamp`, `beforeNextTransaction`, `buildBankTestApp`. |
| [support/owner-matrix.ts](https://github.com/darthjee/ward/blob/main/backend/src/bank/tests/support/owner-matrix.ts) | — | Keyed by a single `accountId`, so it cannot express the (debt, bill, due date) triple the owner-context block needs. |

Helper usage by block (this is what drives the support-file split below):

| Helper | Reads | Used in |
| --- | --- | --- |
| `ACCOUNT_NOT_FOUND` | — | pay, races, per provider bill |
| `calendarRow` | `app` | pay, undo, bill history |
| `ledgerOf` | `repos` | pay, races, undo, per provider bill |
| `recurringOf` / `billOf` | `repos` | pay, undo, per provider bill, bill history |
| `archive` / `unarchive` | `app` | pay, undo, per provider bill, bill history |
| `beforeNextTransaction` | — | races only |
| `todayUtc` / `addDays` | — | pay only |
| `ADMIN`, `BOB_ORG`, `perBillPath`, `occurrencePath` | — | owner contexts (and `occurrencePath` inside `pay`/`undo`) |

## Proposal

Three spec files plus two support files, all in `backend/src/bank/tests/`:

```text
backend/src/bank/tests/
  bill-payments.pay.e2e-spec.ts                pay, races past the pre-checks          (~255 lines of body)
  bill-payments.undo.e2e-spec.ts               undo (+ archived accounts), per provider bill  (~245)
  bill-payments.history.e2e-spec.ts            bill history, owner contexts            (~210)
  support/bill-payments.fixtures.ts            builders, body/path builders, request wrappers, constants
  support/bill-payments.repo-queries.ts        ledgerOf, recurringOf, billOf (take repos explicitly)
```

`bill-payments.e2e-spec.ts` is deleted by the same PR. No other existing file is modified.

### Semantics

1. `bill-payments.pay.e2e-spec.ts` (top-level title `bill payments - pay (e2e)`) holds `pay` and `races past the pre-checks (re-checked under row locks inside the write)` inside `describe.each(CONTEXTS)`. The races block exercises the payment POST routes, so it belongs on the pay axis.
2. `bill-payments.undo.e2e-spec.ts` (`bill payments - undo and provider bills (e2e)`) holds `undo` with its nested `archived accounts`, and `per provider bill`, inside `describe.each(CONTEXTS)`.
3. `bill-payments.history.e2e-spec.ts` (`bill payments - history and owner contexts (e2e)`) holds `bill history` inside `describe.each(CONTEXTS)`, plus `describe('owner contexts')` as a sibling outside `describe.each`, as today.
4. `support/bill-payments.fixtures.ts` exports everything that builds state, issues a request or is a shared constant, and reads only `app`:
   - domain builders: `regular`, `debt`, `provider`, `createBill`, `addRecurring`
   - body builder: `paid`
   - path builders: `occurrencePath`, `billPaymentPath`, `perBillPath`
   - request wrappers: `pay`, `undo`, `payBill`, `undoBill`, `history`, `archive`, `unarchive`
   - query helper: `calendarRow` (issues a GET through `app`, reads no `repos`)
   - constants: `ACCOUNT_NOT_FOUND`, `uniqueName`
   - re-exports: `Body` and `CONTEXTS` from `./reconciliation-e2e.js` (identical definitions already live there, so the Personal/organization axis cannot drift)
5. `support/bill-payments.repo-queries.ts` exports the three `repos` readers, each taking `repos` as its first argument:
   - `ledgerOf(repos, accountId)`
   - `recurringOf(repos, providerId)`
   - `billOf(repos, providerId)`

   It imports `InMemoryBankRepos` as a type only. The fixtures file does not import it, directly or transitively.

### Why the split is pay / undo / history, not pay-undo / history-locks / logging

- The logging file has no content to hold (see *Correction to the parent issue*).
- With logging gone, `pay-undo` + `history-locks` would leave one file at ~520 lines and the other at ~190. That leaves the largest file more than half the original size.
- The ESLint `max-lines: 300` cap is turned off for `*.e2e-spec.ts` (see `backend/eslint.config.*`), so it cannot force the balance. The split therefore follows the routes: the POST routes (`pay` + races), the DELETE routes plus the provider-bill sub-resource (`undo` + `per provider bill`), and the GET routes plus the cross-route matrix (`history` + `owner contexts`). Each file comes out at roughly 210 to 255 lines of body.
- It keeps the #211 cap of at most 3 files per domain.

### Owner contexts placement

The matrix covers 8 routes: 3 POST, 3 DELETE and 2 history GET. No single file of the new split holds a majority of those routes, so the "dominant axis" rule from #211 has no winner. The block goes to the history file, which is the smallest of the three and whose `bill history` block is the only other place `history()` is called. The block stays outside `describe.each`, because it seeds its own fixtures per owner.

### Why `repos` readers get their own file instead of being duplicated

An earlier draft kept `ledgerOf`, `recurringOf` and `billOf` local to each spec and accepted the duplication. The usage table shows that would copy `ledgerOf` into 2 files and `recurringOf`/`billOf` into all 3. A separate file with an explicit `repos` argument removes that duplication. It still meets the original goal: the fixtures file (builders and wrappers) does not depend on `InMemoryBankRepos`.

`calendarRow` reads only `app`, so it moves to the fixtures file instead.

### jest.mock declarations

Each spec file keeps its own six `jest.mock` lines at module scope, copied verbatim. They are not hoisted to a shared helper, as #211 decided. All files stay in the same directory, so the relative paths do not change.

### Wrapper signatures

Every wrapper takes `app` as the first argument, matching `send(app, …)` and `createAccount(app, …)`. There is no currying and no hidden context object:

```ts
export const regular = (app: INestApplication, orgId: number | null, fields: Body = {}, user = ALICE) => ...
export const debt = (app: INestApplication, orgId: number | null, nested: Body = {}, fields: Body = {}, user = ALICE) => ...
export const provider = (app: INestApplication, orgId: number | null, schedule: Body = {}, fields: Body = {}, user = ALICE) => ...
export const createBill = (app: INestApplication, orgId: number | null, providerId: number, payingId: number, fields: Body = {}) => ...
export const addRecurring = (app: INestApplication, orgId: number | null, providerId: number, fields: Body = {}) => ...
export const paid = (payingId: number, fields: Body = {}) => ...

export const pay = (app: INestApplication, orgId: number | null, accountId: number | string, dueDate: string, body: Body, user = ALICE) => ...
export const undo = (app: INestApplication, orgId: number | null, accountId: number | string, dueDate: string, user = ALICE) => ...
export const payBill = (app: INestApplication, orgId: number | null, id: number | string, dueDate: string, body: Body, user = ALICE) => ...
export const undoBill = (app: INestApplication, orgId: number | null, id: number | string, dueDate: string, user = ALICE) => ...
export const history = (app: INestApplication, orgId: number | null, accountId: number | string, query = '') => ...
export const archive = (app: INestApplication, orgId: number | null, id: number) => ...
export const unarchive = (app: INestApplication, orgId: number | null, id: number) => ...
export const calendarRow = (app: INestApplication, orgId: number | null, accountId: number, query = 'from=2026-01-01&to=2026-01-31') => ...

// support/bill-payments.repo-queries.ts
export const ledgerOf = (repos: InMemoryBankRepos, accountId: number) => ...
export const recurringOf = (repos: InMemoryBankRepos, providerId: number) => ...
export const billOf = (repos: InMemoryBankRepos, providerId: number): number => ...
```

`history` gains an explicit `orgId`, which it currently gets from the closure over `describe.each`. It keeps returning the raw supertest request, with `ALICE` hard-coded as today, so callers still choose the expected status. `paid()` and the three path builders take no `app`.

Each spec keeps its own `let app` / `let repos`, filled in its own `beforeAll`, and passes them explicitly.

## Expected

- `backend/src/bank/tests/bill-payments.e2e-spec.ts` no longer exists.
- The three new files together run exactly the same set of `it` blocks as today: none added, none dropped, no assertion weakened.
- No describe block appears in two files, except the `describe.each(CONTEXTS)` wrapper, which appears once in each spec by design.
- Each of the three files carries its own six `jest.mock` declarations.
- `support/bill-payments.fixtures.ts` does not import `in-memory-bank-repos.ts` and exports nothing that reads `repos`.
- `ledgerOf`, `recurringOf` and `billOf` are defined once, in `support/bill-payments.repo-queries.ts`.
- `CONTEXTS` and `Body` are not redefined. They come from `support/reconciliation-e2e.ts`.
- No other existing file changes. `account-type-e2e.ts`, `owner-matrix.ts`, `build-bank-test-app.ts` and `reconciliation-e2e.ts` stay untouched.
- On `backend/`: `yarn coverage`, `yarn lint`, `yarn typecheck` and `yarn build` pass, and `yarn test:integration` is unaffected.

## Design decisions

| Decision | Choice | Rationale |
| --- | --- | --- |
| Logging spec file | Not created | The source file has no logging block; #211 was mistaken. |
| Move `describeRequestLogging` | No | It has no bill-payments consumer; moving it is unrelated churn. |
| Number of spec files | Three: pay / undo / history | Balanced (~210 to 255 lines each) along the POST / DELETE / GET route axes; meets the #211 cap. |
| Races block | Pay file | It exercises the payment POST under row locks. |
| `owner contexts` | History file | The matrix spans 3 POST, 3 DELETE and 2 GET, so no file dominates; the history file is the smallest. |
| Move races into `bill-payment-undo-locks.e2e-spec.ts` | No | That file covers *undo* locks with a different client (`reconciliationClient`); the races are *pay* locks. |
| Extend `owner-matrix.ts` | No, out of scope | Keyed by a single `accountId`; widening it is a separate change. |
| `repos` readers | `support/bill-payments.repo-queries.ts`, explicit `repos` arg | Avoids copying them into 2 to 3 files and keeps the fixtures file free of `InMemoryBankRepos`. |
| `calendarRow` | Fixtures file | Reads only `app`, so it is a request wrapper. |
| `ACCOUNT_NOT_FOUND` | Fixtures file | Used by the pay and undo files. |
| `CONTEXTS`, `Body` | Re-exported from `reconciliation-e2e.ts` | Identical definitions already exist there; no new copy. |
| `uniqueName` dedupe across `account-type-e2e.ts` / `reconciliation-e2e.ts` | Out of scope | Changing other support files widens the diff; fixtures exports its own copy for the bill-payments specs. Repo-wide dedupe belongs to #211's "extract common logic". |
| Wrapper argument order | `app` first, then `orgId` | Same convention as `send()` and `createAccount()`. |
| Currying or context object | Neither | An explicit `app` argument keeps every call site greppable. |
| `jest.mock` declarations | Six per spec file, verbatim | As #211 decided; same directory, so paths are unchanged. |
| Commit strategy | Single commit that creates the three files and the two support files and deletes the original | Every commit must leave the suite green; a rename-only commit cannot. |

### Edge cases (pinned)

- Top-level titles: `bill payments - pay (e2e)`, `bill payments - undo and provider bills (e2e)`, `bill payments - history and owner contexts (e2e)`. No `it` or inner `describe` title changes.
- `archived accounts` stays nested under `undo`.
- `owner contexts` stays outside `describe.each`.
- The races block's local `archiveNow` stays local to that block, because it mutates `repos.accounts.rows` directly.
- The races block keeps reading `repos.accounts.rows`, `repos.accounts.locks`, `repos.billPayments.rows` and `repos.bills.rows` (and similar) inline, through the spec's own `repos`.
- `todayUtc` and `addDays` are imported only by the pay file, `beforeNextTransaction` only by the pay file (races), and `ADMIN`/`BOB_ORG`/`ownerKeysIn` only where they are used. No unused imports.
- `history()` keeps `ALICE` hard-coded and returns the unawaited request.
- The `paid(checking.id, { paid_on: '2026-01-05' })` call shape is unchanged.

## Implementation notes

- Move blocks by copying them from the source file, not by rewriting. A line in a block body changes only to pass `app` (and `repos` for the three readers) to an extracted helper.
- Keep the `.js` extension on relative imports, as the existing ESM-style imports do.
- The two support files are **not** spec files, so `max-lines: 300` and `complexity: 10` apply to them. The fixtures file should land around 80 lines.
- Use `import type` for `INestApplication` and `InMemoryBankRepos`.

## Testing

The work is verified by the existing suite. No new tests: the refactor adds no behaviour to cover.

- **Test-count parity (acceptance).** Before the change, run `docker-compose run ward_tests yarn jest src/bank/tests/bill-payments --json --outputFile=/tmp/before.json`, then the same after the change. Extract each test's `fullName`, strip the top-level describe title, sort, and diff. The diff must be empty. Record the before and after counts in the PR description.
- `bill-payments.pay.e2e-spec.ts` keeps the pay and races scenarios in both contexts.
- `bill-payments.undo.e2e-spec.ts` keeps the undo, archived-accounts and per-provider-bill scenarios in both contexts.
- `bill-payments.history.e2e-spec.ts` keeps the bill-history pagination, ordering, `off_schedule` and 404 scenarios in both contexts, plus the owner-context matrix.
- Local commands for `backend/`: `docker-compose run ward_tests yarn coverage`, `docker-compose run ward_tests yarn lint`, `docker-compose run --rm --no-deps ward_tests yarn build`, `docker-compose run --rm --no-deps ward_tests yarn typecheck`.

## Not applicable

- **Backward compatibility:** test-only change. No route, DTO, schema or public import path changes, and no existing support file is modified.
- **Owning module:** `bank`, under `backend/src/bank/tests/`. No new module and no cross-module access.
- **Performance and security, data sensitivity, memory footprint, caching:** none. No production code changes. The suite boots three apps instead of one, which adds a few seconds to the e2e run and is accepted.

## Context

Spawned from [#211 Reduce specs file size](https://github.com/darthjee/ward/issues/211). That issue lists `backend/src/bank/tests/bill-payments.e2e-spec.ts` as the largest oversized spec and names the accepted remedies: split files, extract common logic, extract factories, extract fixtures. It also states that the split can proceed in parallel with the other files and that each split file keeps its own `jest.mock` declarations. This issue departs from #211 on the logging file (it would be empty) and on the file names (see *Why the split is pay / undo / history*).

Reference docs: [Contributing](https://github.com/darthjee/ward/blob/main/docs/agents/contributing.md) for the file-size and refactoring rules, and [Bank](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank.md) for the bill-payment domain the specs cover.
