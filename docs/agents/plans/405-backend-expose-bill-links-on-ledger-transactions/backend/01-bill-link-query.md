# Bill link query

A new fakeable raw-SQL class, `BillLinkQuery`, mirroring `PaymentGeneratedQuery` and
`TransferCounterpartQuery`:
`links(owner, transactionIds, manager?): Promise<Map<number, BillLinkResponse | null>>`.
`BillLinkResponse` is `{ kind: 'provider_bill' | 'bill' | 'debt', id, description, due_date }`.

Specs first:

- every resolution line: recurring, one-off, debt, card statement (`null`), mismatched provider
  bill (`null`), account type not matching the key shape (`null`);
- all three reference columns map to the same link;
- the lowest BillPayment `id` wins, even when that row resolves to `null`;
- empty ids run no query; many ids run exactly one.

SQL, a single query:

- `bank_bill_payments p` `JOIN bank_accounts a ON a.id = p.source_account_id`, filtered by
  `ownerSqlWhere(owner, 'a')` (never a hand-built filter);
- `LEFT JOIN bank_provider_bills b ON b.id = COALESCE(p.provider_bill_id, p.bill_id) AND
  b.provider_account_id = p.source_account_id`;
- `WHERE` any of the three transaction columns is `IN` the ids (one `?` per id), `ORDER BY p.id`;
- select `DATE_FORMAT(p.due_date, '%Y-%m-%d')`, `a.id`, `a.type`, `a.name`, `b.id`,
  `b.description` and the key columns.

Resolution (a pure function, first match wins): `provider_bill_id` set and `provider_expense`
account and bill joined gives `provider_bill`; `bill_id` likewise gives `bill`; both null and a
`debt` account gives `debt` (account id and name); anything else is `null`. Descriptions are read
live; `due_date` is the BillPayment's nominal date.

## Files to Change

- `backend/tests/bank/transactions/bill-link.query/bill-link.query.spec.ts` (new)
- `backend/src/bank/transactions/bill-link.query.ts` (new)
- `backend/src/bank/bank.module.ts` (register the provider)
