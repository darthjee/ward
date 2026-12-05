# Backfill migration

Add a data migration `backend/src/database/migrations/<YYYYMMDD>12NNNN-bank-link-bill-payment-transfers.ts`.

- Use the next running counter after the latest migration on `main` at implementation time. That
  is `…120029` (the latest is `20261201120028-bank-create-transfers.ts`), unless another one
  merges first.
- Name the class `BankLinkBillPaymentTransfers<timestamp>`.

**Qualifying payments**:

- `status = 'paid'`;
- `payment_transaction_id` and `withdrawal_transaction_id` are both non-NULL;
- both rows still exist;
- `payment.amount = -withdrawal.amount`;
- both rows have `transfer_id IS NULL`.

Payments that fail any of these stay unlinked (edge cases 1 and 2).

**Mapping technique: per-row loop.** It is deterministic and simple, the tables are small, and it
needs no schema change.

1. `SELECT p.id, p.payment_transaction_id, p.withdrawal_transaction_id FROM bank_bill_payments p
   JOIN bank_transactions tp ON tp.id = p.payment_transaction_id JOIN bank_transactions tw ON
   tw.id = p.withdrawal_transaction_id WHERE … ORDER BY p.id`
2. For each row:
   - `INSERT INTO bank_transfers (created_at, updated_at) VALUES (NOW(), NOW())` and read
     `insertId`;
   - `UPDATE bank_transactions SET transfer_id = ? WHERE id IN (?, ?) AND transfer_id IS NULL`.
3. Export the SELECT as a SQL constant, like `20261117120025-bank-expand-provider-bills.ts` does,
   so specs can assert on it.

**Down**:

1. Collect the distinct `transfer_id`s of transactions referenced by
   `bank_bill_payments.payment_transaction_id` / `withdrawal_transaction_id`.
2. Set `transfer_id = NULL` on those transactions.
3. Delete those `bank_transfers` rows.

Manual transfers never involve bill-payment rows, so they are untouched.

## Files to Change

- `backend/src/database/migrations/<ts>-bank-link-bill-payment-transfers.ts`: the new migration.
- `backend/src/database/tests/integration/test-data-source.ts`: add it to `MIGRATIONS`. Without
  this, `migrations-registry.integration-spec.ts` fails.
- `backend/src/database/tests/<ts>-bank-link-bill-payment-transfers-migration.spec.ts`: a unit spec
  with `fake-query-runner.ts` covering the up and down SQL sequence.
- `backend/src/database/tests/integration/bank-link-bill-payment-transfers.integration-spec.ts`: a
  MySQL spec.
  - Setup: `resetDatabase`, then `runMigrationsUpTo('<previous class>')`, then seed.
  - Seed:
    - a qualifying payment, with and without a charge;
    - a payment with a NULL side;
    - a non-mirrored payment;
    - a skipped payment;
    - a manual transfer pair.
  - Run up and assert:
    - only the qualifying payment is linked;
    - the charge is never linked;
    - the manual transfer is untouched.
  - Run down and assert the transfer rows are removed and `transfer_id`s are cleared.
  - Covered by `migrations-round-trip.integration-spec.ts` automatically.
