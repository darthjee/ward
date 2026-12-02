# Issue: Linked transfers: frontend transfer form and client

## Description

*Linked transfers* epic (#86), #185: the frontend form that creates a transfer between two accounts of the same owner, on the shared `bank/common` account detail page (so every eligible account type gets it). Consumes the route from #183 (`POST <base>/accounts/:accountId/transfers.json`, path account = **source**).

## Problem

Once the backend can create linked transfers (#182–#184), users still have no way to start one from the UI: today, moving money between two of their own accounts means two separate manual ledger entries that are not linked, can drift apart, and must be kept consistent by hand.

## Expected Behavior

- On the detail page of an active regular, debt or investment account, a user with write access sees a **Transfer** button.
- It opens an inline form (destination, amount, date, optional description and notes) that is independent of the ledger form.
- Submitting creates the linked pair through `POST <base>/accounts/:accountId/transfers.json` (this account = source), closes the form and reloads the account and its ledger.
- Server errors land on the matching field or in the form alert, with clear messages.

## Solution

### Entry point and placement

- Today only debts, investments and providers render a shortcut bar (`renderShortcuts` slot of `AccountDetailHelper`); regular accounts have none, and the existing shortcut buttons only open the inline ledger form with a preset (`onStartNew(preset)`), which cannot carry a destination account.
- The **Transfer** button is therefore added by the **shared** `AccountDetailHelper`, not by each type's shortcuts: it renders a shortcut row on every eligible account (regular, debt, investment) — appended after the type's own shortcuts when there are some, alone on regular accounts.
- The button toggles an **inline `TransferForm`** under the shortcut row, with **its own state** (own hook, as Investments' *Update value* form does with `useUpdateValueForm`) — it is **not** a preset of the ledger form. It is independent of the ledger form: opening it does not discard the ledger form's unsaved changes, and vice versa. **Cancel** closes and resets it.
- Hidden when: the account is archived, the account is `provider_expense`, or the user cannot write.

### Direction

- **Out only** in v1: the account being viewed is always the **source**. To move money into an account (e.g. an extra payment into a debt), the user opens the paying account and transfers to it. A To / From toggle is a possible follow-up.

### Form

- **Destination** select (required), **amount** (positive, parsed like the other amounts), **date** (defaults to `localToday()`, `max` = `localToday()`, as the ledger form), **description** (optional; placeholder `Transfer to <destination> / Transfer from <this account>` hinting at the automatic labels), **notes** (optional).
- Client-side validation: destination chosen, amount > 0, date present and not in the future. The backend stays the enforcement.
- Hint under the form when the destination is a debt: "A transfer does not pay a scheduled occurrence — use Pay for that."

### Destination list

- The owner's **active** accounts of the **same currency**, excluding this account and `provider_expense`, sorted by name and grouped by type (`<optgroup>` Accounts / Debts / Investments).
- Built from **three parallel** `BankClient.listAccounts(context, { type })` calls (`regular`, `debt`, `investment`; `archived: false`), in a `useTransferDestinations` hook modelled on `common/form/hooks/usePayingAccounts.js`. Accepted for v1 rather than a new endpoint (personal finance: a handful of accounts per owner; the GETs are user-scoped cached).
- Loaded **lazily when the form is first opened**, not on page load (no extra calls for users who never transfer); reloaded on each re-open.
- No eligible destination → the form shows "No other active account in `<currency>`." and Submit is disabled. Load failure → the form's error alert with Retry.

### Client

- A new `client/TransfersClient.js`, **spread into `BankClient`** as `ReconciliationsClient` is, path built with `accountPath(context, accountId, '/transfers')`.
- `createTransfer(context, sourceAccountId, attrs)` → `POST <base>/accounts/:accountId/transfers.json`; body **whitelisted** to `TRANSFER_FIELDS = ['destination_account_id', 'amount', 'date', 'description', 'notes']`; empty `description` / `notes` are omitted. May resolve `undefined` on an expired session (as every `ApiClient` call).

### Role gating

- `useAccountDetail` exposes `canWrite = useCan(ACTIONS.WRITE)` alongside `canManageAccounts` / `canDelete` (WRITE maps to the `user` role — the route's minimum role; Personal is always the owner). UX only: the backend 403 stays the enforcement.

### After submit

- `201 { transfer: { id, source, destination } }` → close and reset the form, then `reload()` the account + ledger (the balance in the header changes, and the new linked row appears on the current page). The backend's `InvalidatesOwner()` already clears the owner's cache prefix, so the destination's ledger is fresh when navigated to.

### Errors (placement map like `BillFormController`'s `ERROR_PLACEMENTS`)

| Code | Placement | Message |
|---|---|---|
| 422 `TRANSFER_SAME_ACCOUNT` | field `destination_account_id` | "Choose a different account" |
| 422 `ACCOUNT_NOT_FOUND` (also an archived destination, as the paying-account resolver does) | field `destination_account_id` | "Account not available" — and the destination list is reloaded |
| 422 `CURRENCY_MISMATCH` | field `destination_account_id` | "The destination must use `<currency>`" |
| 409 `ACCOUNT_ARCHIVED` | form alert | "This account is archived" — and the page reloads (the form disappears) |
| 400 validation | the matching field | the server message |
| 403 / network / 5xx | form alert | the shared `BankErrorAlert` messages |

### Owning module

- Frontend only, in the bank resources: `components/resources/bank/common/transfers/` — `TransferForm.jsx`, `hooks/useTransferForm.js`, `hooks/useTransferDestinations.js`, `controllers/TransferFormController.js` (submit + error placement), `controllers/transferDestinations.js` (pure filter / grouping); `client/TransfersClient.js`.

### Edge cases

- Source of type `debt` is allowed (the epic allows any of regular / debt / investment on either side: e.g. a credit-card cash advance into checking).
- The destination is archived or deleted while the form is open → `ACCOUNT_NOT_FOUND` handling above.
- The source is archived in another tab → `ACCOUNT_ARCHIVED` handling above.
- Double submit → the Submit button is disabled while the request is pending.
- The current ledger page is not page 1 → after reload the new row may be on another page; acceptable (same as adding a transaction today).

### Backward compatibility

- Additive: a new client, a new form and a new shortcut row. Existing shortcuts, the ledger form and its presets are unchanged. Regular accounts gain a shortcut row containing only **Transfer**.

### Performance, security, data, memory, caching

- **Performance** — three small GETs, only when the form is opened; one POST per transfer.
- **Security / data** — no new data exposed: the destination list reuses the existing owner-scoped `accounts.json`; the backend validates ownership (`ACCOUNT_NOT_FOUND` never reveals another owner's account). The client whitelists the body.
- **Memory** — frontend only; no backend footprint change.
- **Caching** — the POST is `Never` / `X-Skip-Cache` and invalidates the owner prefix server-side (#183); the frontend adds nothing. No Navi change.

### Testing (Jasmine, `frontend/specs/` mirroring `assets/js/`)

- `transferDestinations`: same currency, active only, not this account, not `provider_expense`, sorting / grouping by type.
- `useTransferDestinations`: the three `listAccounts` calls (`regular`, `debt`, `investment`, `archived: false`), lazy loading on open, load error + retry, the empty-list message.
- `TransfersClient`: path for Personal and organization contexts, the body whitelist, omitted empty optional fields.
- `TransferFormController`: submit payload, client-side validation, each error code's placement and message, the reload after 201, the destination reload on `ACCOUNT_NOT_FOUND`.
- Detail page: the Transfer button on regular, debt and investment accounts (appended to existing shortcuts); hidden on archived accounts, `provider_expense` accounts and without `ACTIONS.WRITE`; the form opens independently of the ledger form.

### Out of scope

Displaying and editing linked rows in the ledger (#186), backend (#182–#184), docs (#187), linking / unlinking existing transactions (#181), recurring transfers, currency conversion.

## Benefits

- A single action replaces two manual entries, so both sides of a transfer always stay consistent and linked.
- Works on every eligible account type through the shared detail page, with no per-type duplication.
- Additive and low-cost: no new endpoint for the destination list, and no extra requests unless the form is opened.
