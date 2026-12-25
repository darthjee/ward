# Add backend tests

Follow `backend/tests/bank/accounts/` as the 1:1 template for a new `categories/` concern
(per `docs/agents/modules/bank.md#tests`, specs mirror `src/bank/<concern>/` under
`backend/tests/bank/<concern>/`), plus extend the existing transaction and accountant specs for
the new `categoryId` field and refund rows.

- `backend/tests/bank/categories/` — unit specs for `category.service.ts` (CRUD, archive/
  unarchive idempotency and re-check, delete blocked while referenced, `CATEGORY_ARCHIVED` on a
  `kind` edit while archived), `category-conflicts.ts`, the DTOs, and e2e specs driving
  `categories.controller.ts`'s routes (role checks: `admin` required for every write, every
  member can read, 404-before-403 on a non-member, owner-scoped 404 on a foreign id).
  - A source file needing 2+ specs gets its own sub-folder, e.g. `categories/category.service/`,
    mirroring `backend/tests/bank/accounts/account.service/`.
- `backend/tests/support/bank/categories/` — new fixtures/harness folder (e.g.
  `category-dtos.pipes.ts`, `category-service-setup.ts`), mirroring
  `backend/tests/support/bank/accounts/`'s `account-dtos.pipes.ts` / `account-service-setup.ts`.
  Do not add anything to the seven root files of `tests/support/bank/` — a categories-only
  fixture is concern-scoped.
- Extend `backend/tests/bank/transactions/` specs (wherever `counterparty` was covered by
  #382/#385) with the same shape of cases for `categoryId`: create/update accept and persist it,
  response/ledger rows expose `category_id`, no new lock behavior, and a foreign/unknown
  `category_id` answers a uniform 404 (not 422) — assert this divergence explicitly since it's
  easy to regress toward the more common 422 convention.
- Extend `backend/tests/bank/accountant/` (or wherever the preview/mark-sent specs live) with
  refund-detection cases: a positive transaction with an `expense`-kind category appears in the
  preview with a negative amount; a positive transaction with an `income`-kind category (or no
  category) does not appear; mark-sent/mark-unsent succeed on a refund row; the stored
  transaction amount is asserted unchanged after being included in a sent preview.
- Decide whether the new migration (check constraint + generated column on `bank_categories`,
  and the FK on `bank_transactions.category_id`) needs a MySQL-backed integration spec under
  `backend/tests/database/integration/`, mirroring however the accounts migration's own
  integration spec (if any) is structured — only the schema/migration integration specs live
  there per `docs/agents/modules/bank.md#tests`.

## Files to Change

- `backend/tests/bank/categories/` (new folder) — entity/service/conflicts/DTO/e2e specs.
- `backend/tests/support/bank/categories/` (new folder) — fixtures/harness.
- `backend/tests/bank/transactions/...` — extend existing specs for `categoryId`.
- `backend/tests/bank/accountant/...` — extend existing specs for refund detection.
- `backend/tests/database/integration/...` — only if the migration needs an integration spec.
