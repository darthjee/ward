# Bank — Provider-expense accounts

A provider-expense account is an `Account` with `type` `provider_expense`: **one account per
provider** (one tax id, one ledger: an energy company, an ISP, a software vendor), which may
hold several [provider bills](bills/provider-bills.md#provider-bills) (an ISP's internet, phone and mobile),
tracking what the provider charges
and what is paid to it. It also carries the **business expenses for the accountant**. It reuses
[accounts.md](accounts.md) and [transactions.md](transactions.md). Part of the
[Bank module](../bank.md).

Endpoints: [Routes — Bank → Provider-expense object](../../backend/routes/bank/accounts.md#provider-expense-object)
and [Accountant hand-off](../../backend/routes/bank/accountant.md).

## Payable ledger

- A **charge** (what the provider bills) is a **negative** transaction; a **payment** to the
  provider is **positive**. A **refund** from the provider is also positive, told apart by an
  `expense`-kind [category](categories.md).
- The **balance** is what is still owed: `0` = settled, negative = owed, positive = credit with
  the provider (allowed, no warning).
- **Opening anchor** = the amount outstanding when recording starts, usually `0`; any sign is
  allowed.
- A balance at or above zero is nothing special (a provider is an ongoing relationship).
- No `kind` column, no charge ↔ payment link. The **Add charge** / **Add payment** shortcuts
  only pre-fill the inline form (see [ui.md](ui/providers-and-bills.md#providers)).
- Paying a provider from a regular account is two manual transactions, or a bill payment (see
  [Charges and bills](#charges-and-bills)).

## Fields

The common fields apply, with provider labels and no new columns: `bankName` is the
**provider**, `accountNumber` is the **customer / contract number** (still masked), `branch`
stays optional.

Provider fields in `bank_provider_expense_details` (1:1, `account_id` PK and FK, `ON DELETE
CASCADE`, no owner columns):

| Field | Type | Notes |
|---|---|---|
| `forAccountant` | boolean, not null, default `true` | Whether the account's charges are business expenses |
| `providerTaxId` | free text, at most 32 | The provider's tax id (CNPJ…); trimmed, blank → `null`, no format check; shown in full (a business's public identifier) |

The provider carries **no schedule**: the schedule (expected amount, frequency, due day / month,
`bills_from`, `show_in_calendar`) and the **default paying account** live on each of its
provider bills (see [bills.md § Provider bills](bills/provider-bills.md#provider-bills)).
`forAccountant` stays on the provider because it classifies the relationship, not one charge.

### Rules

- A provider-expense account always has a details row (`for_accountant` `true`,
  `provider_tax_id` `null`).
- `for_accountant` never accepts `null`; `provider_tax_id` does, to clear it.
- The nested `provider_expense` body accepts only `for_accountant` and `provider_tax_id`; any
  other key (including a schedule field such as `due_day`) → `400`.
- A currency change (only before any transaction) rescales every bill's `expected_amount` in
  one transaction with row locks (`200.00` BRL → `200` JPY; `12.50` BRL → JPY → 400, and the
  whole PATCH fails), and re-checks every bill's `paying_account_id`.
- On an archived account, any `provider_expense` field → 409 `ACCOUNT_ARCHIVED`.

## Data sensitivity and ownership

- Provider bills are **personal financial data** and inherit their owner through the provider
  account; no bill stores an owner.
- **Personal context** (`/bank`): owner only. The global admin gets **no** access.
- **Organization context** (`/orgs/:orgId/bank`): every member reads; a `user` creates and
  edits provider bills and pays / skips their occurrences; deleting a provider bill, undoing a
  payment and the provider account's structure (create, edit, archive, unarchive, delete) need
  `admin` (see [Organizations → Roles](../auth/organizations.md#roles)). A too-low role gets the
  uniform `403`.
- A non-member and a global admin who is not a member both get the uniform `404`.
- Every provider and provider-bill route sits under `@OwnerScopedController` and takes bodies
  only through `@StrictBody()` (an owner field in a body → `400`).
- Every `409` comes only after the owner-scoped resolve succeeds, so no code leaks the existence
  of a foreign record.

## Accountant hand-off

### What counts

- Every **charge** (negative transaction) of a `forAccountant` account is a business expense,
  whatever its category.
- Every **refund** (positive transaction with an `expense`-kind category, archived or not) of a
  `forAccountant` account is in the hand-off too.
- Any other positive transaction (no category, or `income` kind) is a **payment** and stays out.
- Amounts are exported **as stored**, with no sign flipped: a refund is a positive (negative
  expense) row, so a charge of `-100.00` and a refund of `30.00` net to `-70.00`.
- The hand-off works in Personal and in organizations; each covers only the **active owner**.
- Archived accounts are included, and so are rows dated before the account's
  `opening_date`.

### Preview and CSV

- The **preview** lists the charges and refunds of every `forAccountant` account of the active owner in a
  date range, ordered by date then id. By default only **unsent** rows; `include_sent=true`
  adds the sent ones. A sent row that stopped being a refund is not listed; its mark stays
  visible in the ledger.
- Each row carries the transaction (`id`, `date`, `description`, `amount`,
  `sent_to_accountant_at`) and a nested `account` with only `id`, `name`, `bank_name`,
  `provider_tax_id` and `currency` (no owner fields, no account number, no balance).
- The **CSV is built client-side** from exactly the previewed rows: no CSV route, no backend
  memory, no dependency. Format:
  - UTF-8 **with BOM** (accents in Excel), comma-separated, **CRLF** line endings, `.` decimal
    point, ISO dates;
  - header `Date,Account,Provider,Provider tax id,Description,Amount,Currency` (account name
    and `bank_name` in their own columns);
  - every field quoted, embedded quotes doubled; `amount` is the API string;
  - **formula-injection guard** (OWASP): text cells starting with `=`, `+`, `-`, `@`, tab or
    carriage return get a leading `'`; the numeric amount column is not prefixed;
  - filename `ward-accountant-<from>-<to>.csv`, with no owner or organization name.
- Any totals are **per currency**, never summed.

### Marking as sent

- **Mark as sent** is an explicit action, never automatic on download. It posts **exactly the
  previewed ids**, never a re-evaluated range, and stamps `sentToAccountantAt`. The timestamp is
  truncated to whole seconds, as stored by the `DATETIME` column, so the reply matches what is
  read back later.
- Re-marking is idempotent and keeps the original timestamp. **Mark as unsent** clears it (a
  per-charge undo on the provider detail page).
- **All-or-nothing** — the ids are resolved in one owner-scoped query that locks the
  transaction rows (`SELECT … FOR UPDATE OF t`) inside one DB transaction:
  - any unknown, foreign or wrong-context id → 404, checked first, so nothing is revealed about
    ids the owner can't see;
  - `mark-sent`: accepts charges and refunds of `forAccountant` accounts; a payment, a row of a
    `forAccountant`-off account or of another account type → 400 naming the rejected ids;
  - `mark-unsent`: accepts charges, refunds and any row that already has a mark; unmarked
    payments and other account types → 400, so marks kept after `forAccountant` was turned off
    or a category changed stay undoable;
  - nothing changes on any error.
- **Archived accounts** — marking is allowed (hand-off metadata, not a ledger edit); this is
  the one exception to the archived read-only rule.
- **Editing or deleting a sent row** is allowed with a warning in the UI. A PATCH clears the
  mark when it flips the amount's sign, or when it changes the amount or the category and leaves
  the row neither a charge nor a refund. Every other edit keeps it, including a resend of
  unchanged values.
- Changing a category's `kind`, or archiving it, never touches stored marks: it only changes
  what later previews compute.
  The hand-off mark and the [cleared marker](reconciliation.md) are independent: a sent charge
  stays editable unless it is cleared by a finished statement, and then the
  [lock matrix](reconciliation/lifecycle-and-locks.md#lock-matrix) applies.
- Turning `forAccountant` off keeps existing marks; the account just leaves future previews.

### Caps

Checked in this order by the preview: the dates (`from` / `to` required, `from` ≤ `to`, neither
after UTC today + 1 day), then the range (`to − from` ≤ **366** days), then the rows (more than
**1000** rows (refunds included) → 400 "narrow the range", never a partial list). The mark routes take 1 to
**1000** ids. There is no rate limit (authenticated users in their own context).

### Refunds

A refund and a payment are both positive transactions; the **category** tells them apart. A
positive transaction with an `expense`-kind category on a provider-expense account is a refund
and is exported as stored (positive), netting against the charges. No `isRefund` flag exists.

**Accepted trade-off:** a positive payment tagged with an expense-kind category for personal
tracking, including one created by a bill payment, is treated as a refund.

### Receipts and attachments

No uploads, no file storage, no attachments on charges or exports: the *Receipts / attachments*
epic ([#96](https://github.com/darthjee/ward/issues/96)). A PDF export is the *PDF accountant
export* epic ([#97](https://github.com/darthjee/ward/issues/97)), deferred because of the heavy
library on the 512 MB free tier.

### Alternatives considered

- **A per-transaction flag** — rejected: ticking every charge.
- **Every provider-expense account is for the accountant** — rejected: personal providers would
  leak into the export.
- **A hand-off record table** — rejected: an owner-level record spanning accounts breaks "only
  `bank_accounts` stores the owner".
- **A server CSV route** — rejected: it may drift from the preview, breaks the `.json`
  convention and needs download headers.
- **An `isRefund` flag or `kind` column** — rejected: it reopens the `kind` decision;
  categories cover it.
- **A `Provider` entity with tagged transactions on regular accounts** — rejected: a provider
  expense is an account type, and payees / categories are their own epics.
- **An expense log without payments** — rejected: it can't answer "do I owe this provider
  anything?".

## Charges and bills

A provider's schedule lives only on its `ProviderBill` rows (`bank_provider_bills`), managed
through the provider-bills routes. Recurring bills become derived Calendar occurrences
(`kind: 'provider_bill'`) and one-offs single ones (`kind: 'bill'`); see [bills.md](bills.md).
Paying a provider bill (per-bill route) records a payment plus an optional charge ("Also record
the charge"); that charge feeds the hand-off like any other. The ledger has no link from a
transaction to the bill that produced it: the *Per-transaction bill link* epic
([#140](https://github.com/darthjee/ward/issues/140)). A provider exposes `forAccountant`,
`providerTaxId`, its balance, opening date and archived state. The **Add charge** shortcut
prefills its amount from the provider's single recurring bill (empty with zero or several).

## Deferred

- Receipts / attachments: [#96](https://github.com/darthjee/ward/issues/96)
- PDF accountant export: [#97](https://github.com/darthjee/ward/issues/97)
- Linked transfers: [transfers.md](transfers.md) (manual transfers exclude provider-expense
  accounts; bill payments are the way money reaches a provider)
- Per-transaction bill link: [#140](https://github.com/darthjee/ward/issues/140)
