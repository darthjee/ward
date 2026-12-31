# Pay, skip, undo and history

- `BillSourceResolver.resolve`: accept `debt` and `credit_card` (archived included); everything else stays the uniform 404. Resolving computes no balance, so undo and history stay cheap.
- `BillPaymentService.payOccurrence`: for cards, require an active schedule, a closed statement on `:dueDate`, and either a negative closing balance or an existing payment row (so duplicates answer 409). Otherwise 404. Compute `expected_amount` **before** writing, so the response is not altered by the new payment. Keep this in a helper to respect the complexity and length limits.
- `payment-body.ts`: `record_charge` is accepted, and defaults to true, only for `provider_bill` and `bill`; cards are rejected with 400 like debts.
- `undoOccurrence`: no logic change; it works off-schedule through the resolver.
- `BillHistoryService`: `onSchedule` uses `cardStatementOn` for card sources (ignoring `archived` and `showInCalendar`, ignoring the balance); a cleared cycle marks all rows `off_schedule`.
- Update the JSDoc that says "debt" on the resolver, services and controller.

E2e: linked pair and no charge; skip; paid amount differing; `record_charge` 400; duplicate 409; paying account 422 cases; undo, including off-schedule and cleared; archived card; `user`/`admin` roles; uniform 404; early payment (D3).

## Files to Change
- `backend/src/bank/bills/bill-source.resolver.ts`
- `backend/src/bank/bills/bill-payment.service.ts`
- `backend/src/bank/bills/bill-history.service.ts`
- `backend/src/bank/bills/payment-body.ts`
- `backend/src/bank/bills/bill-payments.controller.ts` (JSDoc only)
- `backend/tests/bank/bills/bill-payments.credit-cards.e2e-spec.ts` (new)
- `backend/tests/bank/bills/bill-history.spec.ts`
- `backend/tests/support/bank/bills/bill-payments-setup.ts`, `bill-payments.fixtures.ts`
