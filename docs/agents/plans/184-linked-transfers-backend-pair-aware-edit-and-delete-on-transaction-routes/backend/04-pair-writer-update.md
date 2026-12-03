# Pair-aware update in TransferPairWriter

Create `backend/src/bank/transfer-pair.writer.ts` (`TransferPairWriter`, `@Injectable`, a provider
in `BankModule`). It holds the mirrored and single-side linked writes, so `transaction.writer.ts`
stays under 300 lines.

- Inject the same collaborators `TransactionWriter` uses:
  - the `Transaction` repository;
  - `PaymentGeneratedQuery`;
  - `ReconciliationQuery`;
  - `AccountTypeRegistry`;
  - `TransferCounterpartQuery`.
- Reuse the writer's helpers by extracting the small pure ones into a shared module, for example
  `transaction-edit-rules.ts`. They are `ticked`, `cleared`, `assertMayEdit`, `assertEditAllowed`
  and `applyEdit`. Do not duplicate them. `TransactionWriter` keeps importing them, with
  unchanged behaviour.

## `update(owner, accountId, row, edit)`

Everything runs inside `mapDeadlock(() => manager.transaction(...))`. Which path to take is
decided from the body: a pair-wide operation is one where `edit.amount !== undefined`.

**Pair-wide (amount present):**

0. Unlocked pre-read of the counterpart:
   `findOne({ where: { transferId: row.transferId, id: Not(row.id) } })` on the indexed
   `transfer_id`. If it is missing, answer the uniform 404.
1. `lockPairAccounts(manager, owner, [accountId, counterpart.accountId])`. Then, for both
   accounts, run the `carriesLedger` check (404) and `assertNotArchived` (`409 ACCOUNT_ARCHIVED`).
2. Read the open statement for each account with `query.openStatement`. Call `lockStatement`
   only for the edited side's open statement, and only when `edit.date` is defined. This happens
   after all account locks.
3. `lockTransfer(manager, row.transferId)`. If it returns `null`, answer the uniform 404 (a
   data-integrity failure, never a 500).
4. Lock both transaction rows `FOR UPDATE` in ascending id.
5. Re-read both rows in full:
   - addressed row gone → 404;
   - addressed `transferId !== row.transferId` → `concurrentUpdate()`;
   - counterpart gone → 404.
6. `assertMayEdit`: the 403 for a payment-generated row, as today.
7. `assertEditAllowed(edited, editedOpen, edit)`, giving `TRANSACTION_CLEARED`. The edited side
   always wins when both sides are cleared.
8. Compare amounts on the re-read state. If `edit.amount` differs from the stored amount, the
   mirror applies:
   - if `cleared(counterpart, counterpartOpen)`, throw `transferCounterpartCleared()`;
   - otherwise set `counterpart.amount = -edit.amount` and save it.
   If the amount is unchanged, nothing is written to the counterpart, even when it is cleared.
   That keeps a retry idempotent.
9. `applyEdit` on the edited row, then the existing untick-on-date-move, for the edited side
   only. Save the row.
10. Serialize exactly like `TransactionWriter.update`:
    `counterpartQuery.counterparts(owner, [saved], manager)`, then `serializeTransaction(...)`.

**Single-side linked (no amount):**

- Same as `TransactionWriter.update`'s lock sequence, with the group row added in its slot:
  1. `lockAccount` on the edited account, then `assertNotArchived`, then the statement lock when
     the date changes;
  2. `lockTransfer` (null → 404);
  3. the edited row lock, then the re-read (`transferId` mismatch → `CONCURRENT_UPDATE`);
  4. 403, then `TRANSACTION_CLEARED`, then apply and untick, then save, then serialize.
- The counterpart is never read for checks and never written. An archived counterpart is
  irrelevant here.

## Unit specs (`transfer-pair.writer.spec.ts`, plus cases in `transaction.service.spec.ts`)

- Mirrored `amount` from either side gives the counterpart the negated value.
- `date`, `description` and `notes` are independent per side.
- Lock matrix:
  - edited side cleared → `TRANSACTION_CLEARED`;
  - counterpart cleared → `TRANSFER_COUNTERPART_CLEARED`;
  - both cleared → `TRANSACTION_CLEARED`;
  - either account archived on a mirrored edit → `ACCOUNT_ARCHIVED`.
- An unchanged amount on a cleared pair is accepted, with no counterpart save.
- `description` / `notes` on a cleared pair are accepted.
- A same-sign magnitude change on an open-ticked side is allowed, and the tick is kept.
- Moving the date out of range unticks only the edited side.
- A missing transfer row or a missing counterpart gives 404. A changed `transferId` gives
  `CONCURRENT_UPDATE`.
- Order: `ACCOUNT_ARCHIVED` before 403. A `user` can edit a linked row (`payment_generated` is
  false).
- Lock order: accounts ascending (including when the edited account has the higher id), then the
  statement, then the transfer row, then the transaction rows ascending.

## Files to Change

- `backend/src/bank/transfer-pair.writer.ts` — new; `TransferPairWriter.update`.
- `backend/src/bank/transaction-edit-rules.ts` — new; the shared pure helpers extracted from the
  writer.
- `backend/src/bank/transaction.writer.ts` — import the extracted helpers. Behaviour unchanged.
- `backend/src/bank/bank.module.ts` — register `TransferPairWriter`.
- `backend/src/bank/tests/transfer-pair.writer.spec.ts` — new.
- `backend/src/bank/tests/transaction.service.spec.ts` — the pair update cases through the
  service.
