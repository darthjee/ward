# Plan: Transaction categories

Issue: [89-transaction-categories.md](../../issues/89-transaction-categories.md)

## Overview

Add a flat, per-owner `Category` list (`name`, `kind` of `income`/`expense`, archive/unarchive,
hard-delete-blocked-while-referenced) to the Bank module, a new nullable `categoryId` on
`Transaction`, a dedicated Categories page in the Bank menu, a category picker on the
transaction form/ledger row, and refund detection on the provider-expense accountant hand-off
(a positive transaction tagged with an `expense`-kind category exports as a negative amount).
Backend builds the entity, routes and accountant-preview change; frontend builds the Categories
page and the transaction-form/ledger wiring, both against the same API contract below.

## Agents involved

- [backend](backend.md)
- [frontend](frontend.md)

## Shared contracts

**Category resource** — `CategoriesController`, `@OwnerScopedController('bank')` (mounted under
both `<base>` prefixes), snake_case bodies:

| Method | Route | Role | Cache | Body / response |
|---|---|---|---|---|
| GET | `<base>/categories.json` | every member | `user-scoped` | `?archived=true` includes archived rows (default: active only), mirroring the accounts list query. Response: array of `{ id, name, kind, archived_at, created_at, updated_at }` — no owner fields |
| POST | `<base>/categories.json` | `admin` | `never` | Body `{ name, kind }` → 201 category object |
| PATCH | `<base>/categories/:id.json` | `admin` | `never` | Body `{ name?, kind? }` → 200 category object |
| POST | `<base>/categories/:id/archive.json` | `admin` | `never` | 200 category object, idempotent |
| POST | `<base>/categories/:id/unarchive.json` | `admin` | `never` | 200 category object, idempotent; re-checks name uniqueness (409 `CATEGORY_NAME_TAKEN`) |
| DELETE | `<base>/categories/:id.json` | `admin` | `never` | 204, or 409 `CATEGORY_HAS_TRANSACTIONS` when any transaction still references it |

- `kind` is exactly `"income"` or `"expense"` (string), required on create, required/non-null on
  update (no third/neutral value). Both backend DTO validation and the frontend `<select>`
  options use these two literal values.
- `name`: required, trimmed, ≤255 chars, unique per owner among **active** categories only
  (case-insensitive / accent-sensitive — the same `active_name_key` generated-column trick as
  `Account.name`). A clash → 409 `CATEGORY_NAME_TAKEN` on create, rename and unarchive.
- **Archived categories are read-only except rename** (mirrors `Account`): changing `kind` on an
  archived category → 409 `CATEGORY_ARCHIVED`.
- Role tier: every category-management write (`POST`/`PATCH`/archive/unarchive/`DELETE`) needs
  `admin` — the same tier as account-structure writes. Assigning a category to a transaction
  stays at the existing `user` tier via the transaction routes (no new role surface there).

**Transaction resource change** — `category_id` (nullable integer) is accepted on
`POST <base>/accounts/:accountId/transactions.json` and
`PATCH <base>/accounts/:accountId/transactions/:transactionId.json`, and returned on every
transaction response and ledger row as `category_id: number | null`. No new lock: a cleared or
payment-generated transaction keeps its existing restrictions, unaffected by this field.

- **Intentional divergence, called out explicitly**: an unknown, archived-and-fine (archived
  categories stay assignable? — no: an archived category is still a valid value to *assign*,
  per the issue's "stays valid and visible on transactions that already carry it" — archived
  only drops out of the *picker for new assignments* on the frontend, the backend itself accepts
  any owner-scoped category id, active or archived) or foreign/cross-context `category_id`
  resolves to a uniform **404**, checked before any 409 — unlike every other foreign id
  currently sent in a bank request body (`paying_account_id`, `provider_account_id`,
  `counterpart_transaction_id`), which answer 422 via `accountNotFoundInBody()` /
  `transactionNotFoundInBody()`. This is a deliberate, documented exception requested by the
  issue text, not an oversight — backend must not reuse the 422 helpers for `category_id`.

**Accountant hand-off (refund detection)** — the preview (`GET accountant/preview.json` or
equivalent) additionally includes **refund rows**: a positive (payment) transaction on a
`forAccountant` provider-expense account whose `category_id` resolves to a category with
`kind: 'expense'`. Its `amount` in the preview/export response is returned **negative**
(sign-flipped at the preview/serialization layer only); the stored `bank_transactions.amount`
itself is never touched. Mark-sent / mark-unsent are extended to accept these refund rows the
same way they accept charges (so the existing "mark as sent" UI action, which posts exactly the
previewed ids, keeps working uniformly on every previewed row) — this is a necessary
consequence of adding refund rows to the preview, not separately spelled out in the issue text,
and is called out as a backend decision in `backend/04-add-refund-detection.md`.

**Frontend role gating** — Categories' admin-only controls (New / Edit / Archive / Unarchive /
Delete) reuse the existing `ACTIONS.MANAGE_ACCOUNTS` permission tier (`admin` minimum) end to
end — no new `MANAGE_CATEGORIES` action on either side, so frontend and backend agree on the
same role without a new concept.

## Notes

- Categories introduces `bank_categories` as a **second** table that stores the owner directly
  (besides `bank_accounts`), widening the Bank module's "only `bank_accounts` stores the owner"
  rule — see `backend/01-add-category-entity-and-migration.md` and the doc carve-out in
  `backend/06-update-backend-docs.md`.
- Doc updates are split by domain: `backend/06-update-backend-docs.md` covers
  `docs/agents/modules/bank.md`, `docs/agents/modules/bank/transactions.md`,
  `docs/agents/modules/bank/provider-expense.md` and
  `docs/agents/backend/routes/bank.md`; `frontend/06-update-frontend-docs.md` covers
  `docs/agents/modules/bank/ui.md` and `docs/agents/architecture/frontend/owner-context.md`.
