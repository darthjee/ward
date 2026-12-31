# Lifecycle

## Decision

The link is computed on read, so it follows the BillPayment rows. No existing write, lock or
status code changes.

| Event | Effect on the link |
|---|---|
| Pay an occurrence | Payment, withdrawal and optional charge all show the same source |
| Skip | No transactions, so no link |
| Edit a transaction | The source and `due_date` stay. A linked pair still mirrors the amount |
| Delete a charge | Allowed as today; payment and withdrawal keep the link |
| Delete an unlinked legacy payment or withdrawal row | Allowed as today; the other sides keep the link |
| Delete a linked bill-payment pair | `409 BILL_PAYMENT_TRANSACTION`, as today |
| Undo | The BillPayment and its surviving transactions are removed together; the existing `409` cases still apply |
| Reconciliation (tick, finish, undo) | No effect; a cleared row still has `bill` |
| Transfer link / unlink | Refused on payment-generated rows, as today |
| Accountant mark / unmark | No effect; a provider charge has both `bill` and `sent_to_accountant_at` |
| Rename a bill or a debt | `description` shows the new value |
| Schedule edit of a recurring bill or a debt | Paid rows keep their nominal `due_date`, even when off-schedule |
| Due date edit of a **one-off** bill | `due_date` follows: the existing code copies the new date onto its BillPayment, paid ones included |
| Account archive | Nothing is rewritten; the link stays readable |
| Delete a bill with a paid row, or an account with transactions | `409`, as today |
| Source deletion that cascades the BillPayment | A surviving transaction becomes ordinary (`bill: null`) |

A BillPayment cannot point at a missing source: the source account and bill foreign keys cascade.
A paid row whose transaction ids are all `null` projects nothing.

## Reference

- [Bank: Bills, payments](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/bills/payments.md)
- [Bank: Transfers](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/transfers.md)
- [`bill-payment.writer.ts`](https://github.com/darthjee/ward/blob/main/backend/src/bank/bills/bill-payment.writer.ts)
- [`bill.service.ts`](https://github.com/darthjee/ward/blob/main/backend/src/bank/bills/bill.service.ts)

## Required tests

- Charge delete keeps the other two links.
- Undo leaves no linked row.
- Archived and off-schedule sources stay linked.
- A one-off due date edit changes `due_date` in the projection; a recurring schedule edit does not.
- A cleared row and a sent charge keep `bill`.
