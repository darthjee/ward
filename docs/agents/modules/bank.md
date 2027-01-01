# Module — Bank

Ward's first domain module, in the **lazy** tier (see
[Modular Pattern](../architecture/modular-pattern.md#module-classification)), table prefix
`bank_`, code in `backend/src/bank/` and `frontend/assets/js/components/resources/bank/`. It
tracks:

- bank accounts and their ledgers;
- business expenses, handed to the accountant;
- bills to pay.

Bank data is **user-or-organization-owned**: every record belongs to exactly one owner, the
user (Personal) or an organization (see
[Organizations → Data ownership](auth/organizations.md#data-ownership)).
A provider holds N provider bills, each recurring or one-off.

## Index

| Page | Concern |
|---|---|
| [bank/accounts.md](bank/accounts.md) | Common account fields, name uniqueness, archive vs delete, regular accounts, data sensitivity |
| [bank/categories.md](bank/categories.md) | The `Category` entity, name uniqueness, archive vs delete, roles |
| [bank/transactions.md](bank/transactions.md) | Ledger, opening anchor, computed balances, `Transaction`, currency, categories, settings |
| [bank/transfers.md](bank/transfers.md) | Linked transfers: scope, link model and pair rule, operations, concurrency, roles, caching, alternatives (index plus `transfers/` sub-docs: model, operations, cross-cutting) |
| [bank/transfer-schedules.md](bank/transfer-schedules.md) | Scheduled transfers: model, recurrence, lifecycle, the protected sweep, security and operations |
| [bank/debt.md](bank/debt.md) | Debt accounts: fields, sign rules, payments and interest, instalments as bills |
| [bank/investment.md](bank/investment.md) | Investment accounts: ledger as current value, movements, informational fields |
| [bank/credit-card.md](bank/credit-card.md) | Credit card accounts: revolving ledger, zero opening balance, statement cycle settings |
| [bank/provider-expense.md](bank/provider-expense.md) | Provider-expense accounts: payable ledger, provider fields, the accountant hand-off |
| [bank/bills.md](bank/bills.md) | Bills index: hybrid bill model, scope, data sensitivity and ownership, owning module, edge cases |
| [bank/bills/provider-bills.md](bank/bills/provider-bills.md) | The `ProviderBill` entity and kinds, schedule fields, one-off bills (`bills.json` projection) |
| [bank/bills/payments.md](bank/bills/payments.md) | Paying, skipping and undoing, payment keys, validation, bill history |
| [bank/bills/calendar.md](bank/bills/calendar.md) | Recurrence rules and the occurrence shape |
| [bank/reconciliation.md](bank/reconciliation.md) | Statement checkpoints, cleared transactions and their lock, the lock matrix, concurrency (index plus `reconciliation/` sub-docs: model, lifecycle and locks, operations, decisions) |
| [bank/ui.md](bank/ui.md) | Index of the bank pages: context and links, Bank menu, shared pages, Accounts, Debts, Investments, Credit cards |
| [bank/ui/linked-transfers.md](bank/ui/linked-transfers.md) | Link / unlink, the Transfer button and form, linked rows |
| [bank/ui/reconciliation.md](bank/ui/reconciliation.md) | The reconciliation UI: statement form, reconcile mode, history, markers and locks |
| [bank/ui/providers-and-bills.md](bank/ui/providers-and-bills.md) | Providers, accountant hand-off, schedule fields and Bill history, Add / edit bill |
| [bank/ui/calendar.md](bank/ui/calendar.md) | The Calendar page: list and month views, entries, Pay / Skip / Undo |
| [Tests](#tests) | Layout of `backend/tests/bank/` (concern folders, placement rule, root) and `backend/tests/support/bank/` |

The per-endpoint reference is [Routes — Bank](../backend/routes/bank.md).

> Folded from spec `docs/agents/specs/recurring-transfers/specs.md` by #428.

## Entities

| Entity | Table | Notes |
|---|---|---|
| `Account` | `bank_accounts` | Every kind of account, with a `type`; stores the owner |
| `Transaction` | `bank_transactions` | The ledger rows of an account; FK `account_id` `ON DELETE RESTRICT`; nullable FK `category_id` `ON DELETE RESTRICT` (`category_id` in the API) |
| `Category` | `bank_categories` | A flat per-owner list to classify transactions; stores the owner |
| `DebtDetails` | `bank_debt_details` | 1:1 with a `debt` account (`account_id` PK and FK, `ON DELETE CASCADE`) |
| `InvestmentDetails` | `bank_investment_details` | 1:1 with an `investment` account, same pattern |
| `ProviderExpenseDetails` | `bank_provider_expense_details` | 1:1 with a `provider_expense` account, same pattern |
| `CreditCardDetails` | `bank_credit_card_details` | 1:1 with a `credit_card` account, same pattern |
| `ProviderBill` | `bank_provider_bills` | Recurring and one-off bills of a provider-expense account (`kind`) |
| `BillPayment` | `bank_bill_payments` | One row per paid or skipped occurrence |
| `Transfer` | `bank_transfers` | The group id of linked transactions (a transfer or a bill-payment pair); no owner columns; `bank_transactions.transfer_id` is a nullable indexed FK `ON DELETE RESTRICT` |
| `TransferSchedule` | `bank_transfer_schedules` | A recurring transfer between two accounts of one owner; no owner columns (inherited through the source account) |
| `TransferOccurrence` | `bank_transfer_occurrences` | One row per recorded occurrence of a schedule; nullable unique FK `transfer_id` `ON DELETE SET NULL` |
| `Reconciliation` | `bank_reconciliations` | A statement checkpoint of an account (`open` or `finished`); `bank_transactions.reconciliation_id` links ticked / cleared rows |

Every FK between these tables is real (same module). Column detail lives in each concern page.

> Folded from spec `docs/agents/specs/recurring-transfers/specs.md` by #428.

## Account types

| `type` | Meaning | Page |
|---|---|---|
| `regular` | An everyday bank account | [accounts.md](bank/accounts.md#regular-accounts) |
| `debt` | A loan being paid off | [debt.md](bank/debt.md) |
| `investment` | One investment | [investment.md](bank/investment.md) |
| `credit_card` | A revolving credit card with a statement cycle | [credit-card.md](bank/credit-card.md) |
| `provider_expense` | Charges and payments with one provider, including business expenses for the accountant | [provider-expense.md](bank/provider-expense.md) |

- `type` is fixed at creation; type-specific fields live in the 1:1 details table and travel as
  a nested object named after the type (`debt`, `investment`, `credit_card`,
  `provider_expense`).
- **The main Accounts list shows `regular` accounts only.** Each other type has its own submenu
  (Debts, Investments, Credit cards, Providers; see [ui.md](bank/ui.md)).
- Every type carries the same ledger (see [transactions.md](bank/transactions.md)).

## Bank ownership contract

- **Only `bank_accounts` and `bank_categories` store the owner** (a category belongs to no
  account): `user_id` and `organization_id` (entity properties
  `userId` / `organizationId`), both nullable, **logical** references to `auth` (no physical
  FK). A DB **check constraint** requires exactly one of them to be set.
- **Owner lookup indexes** — the two unique active-name indexes
  `(user_id, active_name_key)` and `(organization_id, active_name_key)` of both tables double
  as the owner indexes (see [accounts.md](bank/accounts.md#name-uniqueness)).
- **Child records** (transactions, the four details tables, `bank_provider_bills`,
  `bank_bill_payments`) **inherit the owner through their account** and never store a copy.
- **Route prefixes** — every bank controller is declared with
  `@OwnerScopedController('bank')`, so it is mounted under both:
  - personal: backend `/bank/...`, UI `#/bank/...`;
  - organization: backend `/orgs/:orgId/bank/...`, UI `#/orgs/:orgId/bank/...`.

  The proxy adds the external `/api` prefix (`/api/bank/accounts.json`). Both prefixes serve the
  same logic; the owner comes from the route through `OwnerContextGuard` (see
  [Organizations → Owner-context mechanism](auth/organizations/owner-context.md#owner-context-mechanism)).
- **Account-name uniqueness is per owner**: the same name in Personal and in an organization (or
  in two organizations) is allowed.
- **Same owner only** — money moving between a personal and an organization account takes two
  manual transactions, and a bill's paying account must have the bill's owner.
- Responses **never** contain `user_id` / `organization_id`. A wrong context (an organization
  account on a personal route, or the reverse) answers **404**, like an unknown id.
- **Permissions** — in Personal, only the owner, who counts as `owner` and may do everything.
  In an organization, the member's role decides (see
  [Organizations → Roles](auth/organizations.md#roles)):
  - **reads** are open to every member;
  - **everyday writes** (transactions, bills, provider bills, pay / skip, accountant marks) need
    `user`;
  - **deletes, undoing a payment and the account structure** (create, edit, archive, unarchive,
    delete accounts), category management (create, edit, archive, unarchive, delete), and
    editing a payment-generated transaction, need `admin`;
  - nothing is owner-only.

  The per-route table is [Routes — Bank → Minimum role](../backend/routes/bank.md#minimum-role).

Deferred: moving an account between owners
([#93](https://github.com/darthjee/ward/issues/93)) and sharing a personal record with an
organization ([#94](https://github.com/darthjee/ward/issues/94)).

## Routes

See [Routes — Bank](../backend/routes/bank.md). Fourteen thin resident controllers
(`AccountsController`, `TransactionsController`, `TransfersController`,
`TransferLinksController`, `TransferSchedulesController`, `SettingsController`,
`AccountantController`, `CalendarController`, `BillsController`, `BillPaymentsController`,
`ProviderBillsController`, `ProviderBillPaymentsController`, `ReconciliationsController`,
`CategoriesController`)
load the lazy `BankModule` on the first bank request and delegate to its services.
`settings.json` reads the resident `BANK_CONFIG` and does not load the module. The most used
parts are [Accounts](../backend/routes/bank/accounts.md),
[Transactions](../backend/routes/bank/transactions.md) and
[Bills](../backend/routes/bank/bills.md).

## Cache classes

Every bank route is `user-scoped` or `never`:

- `GET` routes are `user-scoped`: they send `X-Cache-Allow` and `Cache-Control: private,
  no-store`, and the proxy caches them per caller;
- writes are `never` and send `X-Skip-Cache`.

Personal routes carry no owner in the URL, so a shared cache would leak data between users:
no bank route may ever be `public`. None goes into Navi's warm-up.

Bank writes invalidate the whole owner prefix; transfer writes rely on that, see
[Transfers → Caching](bank/transfers/cross-cutting.md#caching).

## Module shape

- **Resident part** — the controllers, the entity classes and the boot-validated
  `BANK_DEFAULT_CURRENCY` config (`bank-config.module.ts`). Nest registers routes only at boot,
  and `autoLoadEntities` only sees entities registered before the `DataSource` starts.
- **Lazy part** — `BankModule`: every service, query and piece of business logic, loaded by
  `BankModuleLoader` through `LazyModuleLoaderService#loadOnFirstRequest()`.
- **Dependencies** — only `auth`, through `OwnerContextGuard` and its DI port. `bank` never
  imports `auth` nor queries membership tables.
- **No events** emitted or consumed. Paying a bill is an in-module service call in one DB
  transaction. Linked transfers (create, mirrored edit, delete-both, link / unlink) are in-module
  service calls too.
- **Memory** — no idle cost (lazy) and no heavy dependency: currency data comes from the
  built-in `Intl`, the accountant CSV is built in the browser.

## Tests

`backend/tests/bank/<concern>/` mirrors `backend/src/bank/<concern>/`. The placement rule is
"mirror the source path", as in the [general convention](../contributing.md#backend-backend):
a spec goes to the folder of the unit under test, meaning the source file it is named after or,
for an e2e spec, the controller or route it drives.

- **E2e specs across concerns:** an e2e spec that drives routes from several concerns goes to
  the concern of the controller it primarily drives, or to the root if none dominates.
- **Per-source-file folders:** a source file with two or more specs has a folder named after
  it inside its concern folder, such as `transactions/ledger.query/`, as in the
  [general convention](../contributing.md#backend-backend).
- **Root:** module-level and cross-concern specs stay at `backend/tests/bank/`: config, loader,
  lazy loading, settings, helpers, currency, ledger date, pagination, occurrences and org roles.
  The shared fixtures `account.ts` and `bank-controllers.ts` are not specs: they live in
  `backend/tests/support/bank/`.
- **`tests/support/bank/`:** the shared e2e harness, fixtures and in-memory doubles, plus the
  helpers used only by the MySQL-backed integration specs (`bill-payments-setup.ts`,
  `reconciliation-seed.ts`). It is split by concern into the sub-folders `account-types/`,
  `accountant/`, `accounts/`, `bills/`, `calendar/`, `provider-bills/`, `reconciliations/`,
  `transactions/`, `transfer-links/` and `transfers/`, plus `in-memory/` for the in-memory
  doubles. Seven files stay at its root: `account.ts`, `bank-controllers.ts`, `bank-e2e.ts`,
  `build-bank-test-app.ts`, `lock-states-e2e.ts`, `org-roles.fixtures.ts` and
  `owner-matrix.ts`. A helper that serves one concern goes to
  `tests/support/bank/<concern>/`, even when another concern also imports it; the in-memory
  doubles go to `tests/support/bank/in-memory/`; the shared harness and cross-concern helpers
  stay at the root of `tests/support/bank/`.
- **Integration specs:** the MySQL-backed specs (`*.integration-spec.ts`) live in the concern
  folders, or in the source file's folder when it has one, like any other spec. They use the shared harness in `tests/support/database/integration/`
  (`test-data-source.ts`, `migrated-data-source.ts`), and keep their Bank-only helpers
  in `tests/support/bank/`. Only the schema and migration integration specs stay in
  `tests/database/integration/`.
- **New folders:** create one only when the concern has no folder yet and the spec cannot stay
  at the root.
