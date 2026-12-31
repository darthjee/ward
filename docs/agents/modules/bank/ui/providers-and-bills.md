# Bank — UI: Providers and bills

Part of [Bank — UI](../ui.md). The provider pages, the accountant hand-off, the schedule fields, Bill history and
Add / edit bill.

## Providers

`<ui>/providers…`: `provider_expense` accounts. A provider holds N
[provider bills](../bills/provider-bills.md#provider-bills).

- **List** — columns name, provider, balance, **Bills**, for-accountant marker, currency (no total
  row). **New provider** button and an **Accountant hand-off** link. The right-aligned **Bills**
  column is read from the list payload's `bills_summary` (no per-row request), e.g.
  `3 bills · R$ 250,00 / month + R$ 1.200,00 / year`:
  - singular `1 bill`, plural `N bills`;
  - a zero sum is omitted (`null` and `"0.00"` both count as zero);
  - one-offs and recurring bills without an expected amount count toward N but not the sums;
  - `count: 0` → `—`; a missing `bills_summary` → an **empty** cell, not `—`;
  - the sums are in the provider's single currency;
  - each part (`3 bills`, `R$ 250,00 / month`, `R$ 1.200,00 / year`) stays whole on one line; the
    cell wraps only between parts (at ` · ` and ` + `);
  - archived providers follow the same rules (the row is muted, with the archived badge).
- **Detail**:
  - A provider info block with the tax id and the for-accountant flag (no expected amount,
    frequency or due day: those live on the bills).
  - A **Bills** block below the header, paginated ("No bills yet." when empty): one row per bill
    with description, **kind badge** (Recurring / One-off), expected amount (with its frequency
    for recurring bills, `—` when unset) and due (`Day N` or `Day N of <Month>` for recurring,
    the due date for one-offs). Actions: **Add bill** (`<ui>/bills/new?provider=:id`, also in the
    shortcut bar), **Edit**, **Delete** (with confirmation) and **History**. A delete refused
    with `PROVIDER_BILL_PAID` says, for a recurring bill, to untick *Show in calendar* instead,
    and for a one-off to undo the payment first.
  - On an archived provider, Add bill, Edit and Delete are hidden, but every row (one-offs
    included) keeps its **History** link, which opens the read-only per-bill history (Undo
    hidden).
  - **Add charge** (Out, "Charge") and **Add payment** (In, "Payment") pre-fill the inline form;
    hidden on an archived account. Add charge prefills the amount from the provider's **single**
    recurring bill; with zero or several it stays empty.
- **Sent charges** show "Sent <local date>" under the description and a **Mark as unsent** link
  (no confirmation; still visible on an archived account). Saving an edit of a sent charge first
  asks for confirmation; deleting one adds the warning to the delete confirmation.
- **Create / Edit** — "Bank" is **Provider**, the account number **Customer / contract number**;
  the provider fields are only **For accountant** (on by default) and **Provider tax id**. No
  schedule field is shown or sent.

### Accountant hand-off

`<ui>/providers/accountant`

- Two date inputs, defaulting to the **last full month** of the browser's local date; the API
  receives explicit `YYYY-MM-DD` dates. Client-side checks (both dates, `from` ≤ `to`) show an
  inline message and send nothing; the API's 400s show in the error alert.
- An **Unsent only** toggle, on by default.
- The preview loads on open and reloads whenever a date or the toggle changes; there is no
  Preview button. Download and Mark are disabled while loading.
- The preview list (date, provider, description, amount, currency, sent date) with **per-currency
  totals**, summed exactly in minor units, one line per currency.
- **Download CSV** — exactly the loaded rows, built by a pure module
  (`providers/common/accountantCsv.js`; format in
  [provider-expense.md](../provider-expense.md#preview-and-csv)). Allowed on an empty preview.
- **Mark as sent** — enabled when the preview has rows (downloading first is not enforced);
  asks "Mark N charges as sent?", posts the loaded ids, then reloads and shows "N charges
  marked as sent".

## Schedule fields and Bill history

**Debts** keep the account-level schedule:

- **Create / Edit** gain **Bills from** (filled with the browser's local today when a due day is
  first entered; the backend fallback uses UTC today),
  **Show in Calendar** (on by default) and **Default paying account** (the owner's non-archived
  `regular` accounts in the account's currency; optional).
- **Detail** shows those three values and a **Bill history**: payments and skips, newest first,
  paginated, with an **Off-schedule** badge and an **Undo** action per row. Undo asks for
  confirmation; it is hidden when the account is archived.

**Credit cards** show the same **Bill history** on the card detail, for its statements
(`accounts/:accountId/bill-payments.json`); see [Credit cards](../ui.md#credit-cards).

**Providers** have a **per-bill history** at `<ui>/bills/:billId/history`, reached from the bill
row (`provider-bills/:id/bill-payments.json`). It lists only that bill's payments and skips, with
the same badges and Undo. The page has a back link to the provider and a header
`<description> — <provider name>` with the kind badge (and the expected amount with its
frequency for recurring bills). Undo is hidden on an archived provider, whose history stays
readable. For paid provider-bill payments, the Undo confirmation always warns that the recorded
charge may already have been sent to the accountant.

## Add / edit bill

`<ui>/bills/new` (optionally `?provider=:id`), `<ui>/bills/:billId/edit`; `<ui>/bills` redirects to
the Providers list.

- A **Kind** selector (One-off / Recurring; a new form starts on One-off), **disabled on edit**:
  `kind` is never sent on a PATCH. The provider select is also disabled when editing a recurring
  bill (a recurring bill never moves to another provider).
- **One-off** fields: provider (the owner's non-archived provider-expense accounts), paying
  account (the owner's non-archived `regular` accounts in the provider's currency, refreshed when
  the provider changes, **required on create and edit**), due date (past allowed, defaulting to
  the local today), amount, description, notes.
- **Recurring** fields: provider, description, expected amount (optional), frequency (monthly by
  default), due day, due month (yearly only), bills from (filled with today when a due day is
  first entered), **Show in calendar** (on by default) and default paying account (optional).
- Next to *Show in calendar* the form says "Untick to stop this bill. Its payment history is
  kept.": there is no per-bill archiving yet (*Archive an individual provider bill*,
  [#141](https://github.com/darthjee/ward/issues/141)).
- **Server errors** — `PROVIDER_BILL_NAME_TAKEN` on the description, `CURRENCY_MISMATCH` and
  `ACCOUNT_NOT_FOUND` on the paying account; `PROVIDER_BILL_LIMIT`, `ACCOUNT_ARCHIVED`,
  `PROVIDER_BILL_KIND_LOCKED`, `PROVIDER_BILL_PROVIDER_LOCKED`, `PROVIDER_BILL_PAID` and
  `BILL_PAID` ("undo the payment first") in the form alert. A 422 never reveals more than the
  server says; a 404 (including a bill of an archived provider) renders Not found.
- **Delete** asks for confirmation.
- Save, cancel and delete return to the provider's detail page (or the Providers list).
- An unavailable `?provider=` (unknown, archived, other owner) is silently dropped from the
  preselect.
