# Transfer entity, Transaction.transferId and registration
Add the entity and mapping; register `Transfer` everywhere bank entities are registered. No
TypeORM relations, no repository use, no service.

- `backend/src/bank/entities/transfer.entity.ts`: `@Entity('bank_transfers') export class Transfer`
  with `@PrimaryGeneratedColumn() id!: number`, `@CreateDateColumn({ name: 'created_at' }) createdAt!: Date`,
  `@UpdateDateColumn({ name: 'updated_at' }) updatedAt!: Date`, following the file style of
  `reconciliation.entity.ts` (decorator on its own line, 4-space property indent). Docblock in the
  style of `Reconciliation` / `BillPayment`: owns `bank_transfers`, never stores an owner (inherits
  it through its transactions), rows link through `bank_transactions.transfer_id`
  (`ON DELETE RESTRICT`, declared in the migration only).
- `backend/src/bank/entities/transaction.entity.ts`: right after `reconciliationId`, add

  ```ts
  /** Nullable FK to `bank_transfers` (`ON DELETE RESTRICT`, declared in the migration only); set only by the transfer route. */
  @Column({ name: 'transfer_id', type: 'int', nullable: true })
    transferId!: number | null;
  ```
- Add `Transfer` to both `TypeOrmModule.forFeature([...])` lists, between `Reconciliation` and
  `Transaction`: `backend/src/bank/bank-routes.module.ts` (resident) and
  `backend/src/bank/bank.module.ts` (lazy).
- Add `Transfer` to the `ENTITIES` array in `test-data-source.ts` (next to `Reconciliation`).
- In-memory repos: `transactions.create` in `in-memory-bank-repos.ts` defaults `transferId: null`
  alongside `reconciliationId: null`; add a spec
  `it('defaults transferId to null on new transactions', …)` following the
  `reconciliationId` one in `in-memory-reconciliation-repos.spec.ts` (same file, or a sibling
  in-memory repos spec).

## Files to Change
- `backend/src/bank/entities/transfer.entity.ts` — new entity.
- `backend/src/bank/entities/transaction.entity.ts` — `transferId` column.
- `backend/src/bank/bank-routes.module.ts` — register `Transfer` in `forFeature`.
- `backend/src/bank/bank.module.ts` — register `Transfer` in `forFeature`.
- `backend/src/database/tests/integration/test-data-source.ts` — add `Transfer` to `ENTITIES`.
- `backend/src/bank/tests/support/in-memory-bank-repos.ts` — `transferId: null` default.
- `backend/src/bank/tests/support/in-memory-reconciliation-repos.spec.ts` — default-null spec.
