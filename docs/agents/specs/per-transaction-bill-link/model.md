# Model and source resolution

## Decision

The only source of truth is `bank_bill_payments`. A transaction is linked when a BillPayment row
references it in `payment_transaction_id`, `withdrawal_transaction_id` or
`charge_transaction_id`.

- **No migration and no backfill.** No column on `bank_transactions`, no join table, no owner
  column and no new BillPayment field.
- **No new index.** The three transaction columns are real foreign keys, so MySQL (InnoDB)
  already indexes them. They are not unique: the application never references one transaction
  from two rows. If it happens anyway, the row with the lowest BillPayment `id` wins.

## Source resolution

Resolved from the matching BillPayment row. The first matching line wins.

| BillPayment row | Source account type | `kind` | `id` | `description` |
|---|---|---|---|---|
| `provider_bill_id` set (recurring) | provider expense | `provider_bill` | ProviderBill id | ProviderBill description |
| `bill_id` set (one-off) | provider expense | `bill` | ProviderBill id | ProviderBill description |
| both null | `debt` | `debt` | source account id | account name |
| both null | `credit_card` | no link (`bill: null`) | | |

- Recurring and one-off bills are both rows of `bank_provider_bills`. There is no separate bill
  table. The column that is set decides the kind.
- **"Both ids null" does not mean debt.** Card statement payments have the same key shape, so the
  lookup must join the source account and check its type.
- `description` is **live**: it is read at request time, so a rename shows on the next read. The
  transaction's own `description` is a stored snapshot and does not change.
- `due_date` is always the BillPayment's **nominal** `due_date`, never the weekend-shifted date or
  `paid_on`.

- The ProviderBill must belong to the source account: join on
  `id = COALESCE(provider_bill_id, bill_id)` **and** `provider_account_id = source_account_id`.
  The foreign keys do not enforce this, so a mismatched row resolves to `bill: null` and never
  exposes another account's bill.

## Which account each side lives on

| Side | Account of the transaction |
|---|---|
| payment | BillPayment source account |
| withdrawal | BillPayment **paying** account |
| charge (optional, provider bills only) | BillPayment source account |

The lookup therefore goes from transaction id to BillPayment to **source account** (for the owner
and the type). It never assumes the transaction's account is the source account.

## Reference

- [`bill-payment.entity.ts`](https://github.com/darthjee/ward/blob/main/backend/src/bank/entities/bill-payment.entity.ts)
- [`provider-bill.entity.ts`](https://github.com/darthjee/ward/blob/main/backend/src/bank/entities/provider-bill.entity.ts)
- [`payment-generated.query.ts`](https://github.com/darthjee/ward/blob/main/backend/src/bank/transactions/payment-generated.query.ts)
- [Bank: Bills, payments](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/bills/payments.md)

## Required tests

- Each resolution line, including a card statement payment resolving to `null`.
- A withdrawal on the paying account resolves through the source account.
- A renamed bill and a renamed debt show the new `description`.
