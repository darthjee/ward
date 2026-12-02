# Issue: Linked transfers: link / unlink existing transactions

## Description

Follow-up to #86 (Linked transfers). Two operations deferred from #86's first version:

- **Link** two existing, unlinked transactions as a transfer — e.g. the manual pairs recorded
  before #86 shipped.
- **Unlink** a transfer — keep both rows as ordinary, independent transactions.

### Decisions it must respect

- The link model, same-owner / account-type / currency rules and the pair locks defined in #86.
- No heuristic auto-linking of existing data: linking is always an explicit user action (false
  positives would mirror edits and delete both rows).

### Origin

Deferred by #86 during its enhancement.

## Problem

Transfers recorded before #86 shipped (or entered as two manual transactions by habit) stay as
two independent rows: edits and deletes drift apart, which is exactly what #86 fixes for new
transfers. And once a pair is linked, there is no way back short of deleting both rows — which
is blocked as soon as either side is cleared, and loses both rows otherwise.

## Expected Behavior

### Scope

#### In scope

- **Link** — from a transaction on one account, pick a counterpart transaction on another
  account of the same owner; both become one linked transfer with #86's semantics (mirrored
  amount, delete-both, pair locks).
- **Unlink** — from either side of a manual transfer; both rows stay, as ordinary transactions.
- **Picker** — the user chooses the counterpart's account, then a row from that account's
  ledger; nothing is linked without the user choosing a row.
- Backend and frontend, in **this single issue** (no Epic split).

#### Out of scope

- Any automatic or bulk linking (see Alternative solutions).
- Bill-payment groups (#180): they can be neither linked by this route nor unlinked by it.
- Changing amounts, dates or descriptions as part of linking — the rows must already match.

### Validation when linking

Linking is called on a **path transaction** (the row the user starts from) and names the
**counterpart** in the body. Check order follows the bank convention **404 → 400 → 422 → 409**.

| # | Case | Response |
|---|---|---|
| 1 | Path account / transaction missing, of another owner, or path account is `provider_expense` | Uniform 404 (as every path id; the action isn't offered on `provider_expense`) |
| 2 | Body missing / malformed `counterpart_transaction_id` | 400 |
| 3 | Counterpart missing, of another owner, on a `provider_expense` account, or on an **archived** account | One uniform 422 `TRANSACTION_NOT_FOUND` (new body-reference code, modelled on `ACCOUNT_NOT_FOUND`) — never reveals whether another owner's transaction exists. An archived counterpart account counts as "not found", the same convention as `paying-account.resolver.ts` (archived → `ACCOUNT_NOT_FOUND`); the picker already hides archived accounts |
| 4 | Counterpart on the **same account** (including the path row itself) | 422 `TRANSFER_SAME_ACCOUNT` (reused from #86) |
| 5 | **Currency mismatch** between the two accounts | 422 `CURRENCY_MISMATCH` (reused) |
| 6 | Amounts are **not opposite and equal** (`a.amount ≠ −b.amount`, which also covers same sign) | 422 `TRANSFER_AMOUNT_MISMATCH` (new) |
| 7 | Path account **archived** | 409 `ACCOUNT_ARCHIVED` (as today) |
| 8 | Either row **already linked** (`transfer_id` set) or **payment-generated** | 409 `TRANSACTION_NOT_LINKABLE` (new), with `reason: "already_linked" \| "payment_generated"` and `side: "self" \| "counterpart"` so the UI can explain it |

- **Direction** comes from the signs (the negative row is the source), as in #86 — no direction
  field in the body.
- **Dates** — no constraint: #86 keeps dates independent per side because real transfers land
  days apart.
- **Descriptions / notes** — untouched; no automatic "Transfer to …" relabelling.

### Unlinking

- Sets `transfer_id = NULL` on **both** rows and **deletes the `bank_transfers` row**, in one DB
  transaction (no orphan transfer rows, consistent with delete-both in #86).
- Amounts, dates, descriptions, notes and reconciliation ticks are unchanged.
- Callable from **either** side; the result is the same.
- On a row that isn't linked → 409 `TRANSACTION_NOT_LINKED` (new).
- On a bill-payment group (#180) → 409 `TRANSACTION_NOT_LINKABLE` with `reason:
  "payment_generated"`; unlinking a bill payment is the Undo flow, not this route. #180 must
  keep that rule when it puts bill payments on the link model.
- Archived account on either side → **allowed** (unlink changes no ledger value; it only lifts
  the pair rules, and blocking it would leave the user stuck with a pair on an archived account).

### Reconciliation

Linking and unlinking change **no amount, date or tick** — only which rules apply to future
edits. So both are **allowed whatever the reconciliation state** of either side (uncleared,
open-ticked, cleared):

- Linking two cleared rows is safe: the pair rule then locks amount and delete, which were
  already locked per row.
- Linking a cleared row to an uncleared one is safe: the pair rule from #86 then blocks mirrored
  amount edits and delete-both on the uncleared side (409 `TRANSFER_COUNTERPART_CLEARED`) — which
  is exactly the protection linking is meant to add.
- Unlinking a cleared pair only drops the pair rule; each row keeps its own per-row lock.
- Open ticks are kept on both sides in both directions.

### Edge cases

| # | Case | Behaviour |
|---|---|---|
| 9 | **Two concurrent link requests** claiming the same row (A↔B and A↔C) | The writer locks both transaction rows `FOR UPDATE` in ascending id order (no deadlock), re-checks `transfer_id IS NULL` inside the DB transaction; the loser gets 409 `TRANSACTION_NOT_LINKABLE` / `already_linked` |
| 10 | **Counterpart account archived while linking** | The counterpart resolver share-locks the counterpart account (`pessimistic_read`) inside the DB transaction, as `paying-account.resolver.ts` does, so it can't be archived under the link |
| 11 | **Unlink concurrent with a mirrored PATCH or delete-both** | Unlink takes the same `FOR UPDATE` lock on the `bank_transfers` row as #184's writer; whichever runs second sees the new state (unlinked → ordinary PATCH; deleted → 404) |
| 12 | **Link → unlink → link again** | Allowed; each link creates a new `bank_transfers` row |
| 13 | **Moving an account between owners** (#93) | Unchanged constraint from #86: #93 must block or unlink. Unlink now exists, so #93 can offer it |
| 14 | **Link a pair whose descriptions disagree** | Allowed — descriptions are independent per side in #86 |

### Roles and data sensitivity

| Operation | Role | Why |
|---|---|---|
| Link | `user` | Like editing a transaction: changes no ledger value; both rows are in the same organization |
| Unlink | `user` | Reversible, changes no ledger value |

- **Personal** — owner only. Too-low role → uniform 403; miss → uniform 404; Ward's global
  `is_admin` sees nothing.
- Deleting a linked row still needs `admin` (#86), so a `user` linking two rows does not gain
  the power to delete anything.
- **Data exposure** — no new read route; responses reuse #86's `transfer` field.

## Solution

### API

All under `<base>/accounts/:accountId/transactions/:transactionId/…` — the transfer link is a
**sub-resource of the transaction**, so link and unlink never collide with #86's rule that
delete/edit of a transfer go through the transaction routes.

| Method | Path | Body | Response | Role | Cache |
|---|---|---|---|---|---|
| POST | `…/transfer.json` | `{ "counterpart_transaction_id": 42 }` | `201 { transfer: { id, source, destination } }` (same shape as #183's create) | `user` | `never` |
| DELETE | `…/transfer.json` | — | `204` (as the existing transaction DELETE) | `user` | `never` |
No new GET route: the picker reuses the existing `accounts.json` and ledger routes.

### UI (shared `bank/common` account detail)

- **Link** — on an unlinked, non-payment-generated row, a "Link as transfer" action opens a
  two-step picker:
  1. **Account** — the owner's active accounts of the same currency, excluding this account and
     `provider_expense` (the same list and per-type `accounts.json` calls as #185's destination
     select — share the code).
  2. **Row** — that account's ledger (existing paginated route). Rows that can't be linked are
     shown **disabled with a reason**, computed client-side from fields the ledger already
     returns: amount ≠ −X ("amount doesn't match"), `transfer` set ("already linked"),
     `payment_generated` ("bill payment"). Choosing an enabled row calls POST.
  The server still validates everything (the UI check is a convenience).
- **Unlink** — on a linked row, an "Unlink transfer" action with a confirmation: "Both rows stay
  as independent transactions in `<this>` and `<counterpart>`."
- **Errors** — `TRANSACTION_NOT_LINKABLE` / `TRANSFER_AMOUNT_MISMATCH` mapped to readable
  messages (a race lost between listing and linking is the realistic case).
- **Role gating** via `useCan`: both actions → `ACTIONS.WRITE`.

### Owning module

- **`bank`**, lazy tier; no new module, no new table, **no migration** (#182's schema suffices).
- **Resident** — the two routes on the existing thin transfer controller from #183 (or a
  sibling `TransferLinksController`, planner's call), `@OwnerScopedController('bank')`.
- **Lazy** — `TransferService` gains `link` / `unlink`; a `transfer-link.writer`
  (one DB transaction, the locks above); a counterpart resolver modelled on #183's destination
  resolver (owner, type, archived, currency), sharing code with it where natural.
- **Cross-module** — nothing new; no events.
- **Docs** — this issue updates the permanent docs itself, without waiting for #187:
  `docs/agents/modules/bank/transfers.md` (create it, or extend it if #187 landed first) and
  `docs/agents/backend/routes/bank.md`.

### Backward compatibility

- Purely additive: two new routes, new error codes, no schema change, no backfill.
- Existing rows stay unlinked until the user links them.
- Existing transaction routes and bodies unchanged; `transfer_id` is still never accepted in a
  transaction body.

### Caching

- POST / DELETE: `@CachePolicy(CacheClass.Never)` (`X-Skip-Cache`), class-level
  `InvalidatesOwner()` — both rows share one owner, so the owner-prefix invalidation clears both
  ledgers at once (same reasoning as #86).
- No new GET routes; nothing for Navi to warm. The picker's `accounts.json` and ledger reads are
  existing `user-scoped` routes, invalidated by the owner-prefix invalidation of every write.

### Performance, security and memory

- No new read path: the picker uses existing paginated routes.
- Link / unlink: two row locks + one insert/delete; no contention beyond the pair.
- Security: every id re-resolved against the owner; uniform 404 / 422 never reveal another
  owner's data; bodies never logged.
- Memory: no new dependencies, all logic in the lazy `BankModule`; negligible.

### Testing strategy

- **Unit** — link writer (happy path, each validation row 1–8, all-or-nothing); unlink (both
  rows nulled, transfer row deleted, ticks kept, not-linked 409, payment-generated 409); counterpart
  resolver; DTO specs.
- **E2E** (`transfer-links.e2e-spec.ts`) — `owner-matrix.ts` (Personal / organization, cross-owner
  → 422, non-member → 404, roles); link → mirrored PATCH works → unlink → PATCH no longer mirrors;
  reconciliation states (cleared on either / both sides, link and unlink both succeed, pair rule
  applies after link); cache headers.
- **Integration (real MySQL)** — concurrent links on the same row (one 409); unlink vs mirrored
  PATCH serialized by the transfer-row lock.
- **Frontend (Jasmine)** — picker (account filtering, disabled rows with reasons, submit), unlink confirmation, error
  messages, role gating.
- **Cache review** — the cache agent checks the two routes' cache classes.

### Alternative solutions

| Alternative | Verdict |
|---|---|
| **Heuristic auto-link / bulk "link all suggestions"** | Rejected (#86): false positives mirror edits and delete both rows |
| **"Convert" = delete both rows + create a transfer** | Rejected: impossible once either side is cleared, loses ticks, notes and ids |
| **Candidate endpoint** (GET of matching rows across accounts) | Rejected: a new route, query and cache entry for a rare action; the account → ledger picker reuses existing routes and disables invalid rows client-side |
| **Transfer-level routes** (`POST transfers/link.json`, `DELETE transfers/:id.json`) | Rejected: `DELETE transfers/:id` would read as "delete the transfer" and contradicts #86's single way to delete; the transaction sub-resource is unambiguous |
| **Allow linking with an amount fix-up** (mirror one side onto the other) | Rejected: would silently change a ledger value, possibly a cleared one |

### Dependencies

- Backend needs #183 (transfer service, destination resolver, `transfer` response field) and
  #184 (pair-aware edit/delete + the transfer-row lock) merged first.
- Frontend needs #185 / #186 (transfer client, linked-row marker).
- Docs are updated here directly (see Owning module); #187 doesn't need to wait.
