import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Not, type EntityManager, type Repository } from 'typeorm';
import { transferCounterpartCleared } from './transfer-conflicts.js';
import { TransferCounterpartQuery } from './transfer-counterpart.query.js';
import { lockPairAccounts, lockPairRows, lockTransfer } from './transfer-locks.js';
import { assertDeletable, assertNotBillPayment } from './transfer-pair-guards.js';
import type { OwnerContext } from '../../core/owner/owner-context.js';
import { ownerNotFound } from '../../core/validation/parse-id.js';
import { AccountTypeRegistry } from '../account-types/account-type.registry.js';
import { syncBillPaymentAmount } from '../bills/bill-payment-amount-sync.js';
import type { Account } from '../entities/account.entity.js';
import type { Reconciliation } from '../entities/reconciliation.entity.js';
import { Transaction } from '../entities/transaction.entity.js';
import { Transfer } from '../entities/transfer.entity.js';
import { concurrentUpdate, mapDeadlock } from '../reconciliations/reconciliation-conflicts.js';
import { assertNotArchived, lockAccount, lockStatement } from '../reconciliations/reconciliation-guards.js';
import { ReconciliationQuery, type LockedTransaction } from '../reconciliations/reconciliation.query.js';
import { BillLinkQuery } from '../transactions/bill-link.query.js';
import { PaymentGeneratedQuery } from '../transactions/payment-generated.query.js';
import { savedTransactionResponse } from '../transactions/saved-transaction-response.js';
import { applyEdit, assertEditAllowed, assertMayEdit, cleared, type TransactionEdit } from '../transactions/transaction-edit-rules.js';
import type { TransactionResponse } from '../transactions/transaction-response.js';

/** Where a side of a transfer lives. */
interface RowRef {
  id: number;
  accountId: number;
}

/** A side with its locked account and that account's open statement. */
interface Side extends RowRef {
  account: Account;
  open: Reconciliation | null;
}

/** A side as re-read under the locks: the locked narrow columns and the full row. */
interface LockedSide extends Side {
  locked: LockedTransaction;
  transaction: Transaction;
}

/**
 * The locked, pair-aware writes of the rows of a linked transfer (lazy `BankModule`). One DB
 * transaction takes the lock order account rows (ascending id), then the open statement of the
 * edited side (date edit), then the `bank_transfers` row, then the transaction rows (ascending
 * id). A PATCH carrying an amount is pair-wide and mirrors it onto the counterpart; any other
 * PATCH locks, checks and writes the addressed side only. A DELETE is always pair-wide. A
 * rejected request applies nothing.
 */
@Injectable()
export class TransferPairWriter {
  private readonly transactionRepository: Repository<Transaction>;
  private readonly paymentGenerated: PaymentGeneratedQuery;
  private readonly query: ReconciliationQuery;
  private readonly registry: AccountTypeRegistry;
  private readonly counterpartQuery: TransferCounterpartQuery;
  private readonly billLinks: BillLinkQuery;

  /**
   * @param {Repository<Transaction>} transactionRepository - The transaction repository (its manager opens the write transaction).
   * @param {PaymentGeneratedQuery} paymentGenerated - The owner-scoped payment-generated lookup.
   * @param {ReconciliationQuery} query - The statement lookups and the row lock.
   * @param {AccountTypeRegistry} registry - The account type handlers.
   * @param {TransferCounterpartQuery} counterpartQuery - The batched transfer counterpart lookup.
   * @param {BillLinkQuery} billLinks - The batched bill link lookup.
   */
  constructor(
  @InjectRepository(Transaction) transactionRepository: Repository<Transaction>,
    paymentGenerated: PaymentGeneratedQuery,
    query: ReconciliationQuery,
    registry: AccountTypeRegistry,
    counterpartQuery: TransferCounterpartQuery,
    billLinks: BillLinkQuery,
  ) {
    this.transactionRepository = transactionRepository;
    this.paymentGenerated = paymentGenerated;
    this.query = query;
    this.registry = registry;
    this.counterpartQuery = counterpartQuery;
    this.billLinks = billLinks;
  }

  /**
   * Edits one side of a transfer under the locks; an `amount` is mirrored (negated) onto the
   * counterpart.
   * @param {OwnerContext} owner - The resolved owner.
   * @param {number} accountId - The account id of the addressed row.
   * @param {Transaction} row - The addressed row as pre-read, with its `transferId`.
   * @param {TransactionEdit} edit - The validated fields (the amount keeps the row's sign).
   * @returns {Promise<TransactionResponse>} The updated transaction, with its statement, transfer and bill links.
   * @throws {NotFoundException} The uniform 404 when a part of the transfer is not found.
   * @throws {ConflictException} 409 `ACCOUNT_ARCHIVED`, `TRANSACTION_CLEARED`,
   *   `TRANSFER_COUNTERPART_CLEARED`, `CONCURRENT_UPDATE`.
   * @throws {ForbiddenException} The uniform 403 when an organization `user` edits a payment-generated transaction.
   */
  async update(owner: OwnerContext, accountId: number, row: Transaction, edit: TransactionEdit): Promise<TransactionResponse> {
    const transferId = row.transferId as number;
    const ref = { id: row.id, accountId };

    return mapDeadlock(() => (edit.amount === undefined
      ? this.#updateSide(owner, transferId, ref, edit)
      : this.#updatePair(owner, transferId, ref, edit)));
  }

  /**
   * Hard-deletes both sides of a transfer, then its `bank_transfers` row, under the pair locks.
   * Open-ticked sides are deleted with their ticks.
   * @param {OwnerContext} owner - The resolved owner.
   * @param {number} accountId - The account id of the addressed row.
   * @param {number} transactionId - The addressed transaction id.
   * @returns {Promise<void>}
   * @throws {NotFoundException} The uniform 404 when a part of the transfer is not found.
   * @throws {ConflictException} 409 `ACCOUNT_ARCHIVED` (either account), `TRANSACTION_CLEARED`,
   *   `TRANSFER_COUNTERPART_CLEARED`, `CONCURRENT_UPDATE`; 409 `BILL_PAYMENT_TRANSACTION` when a side
   *   is a bill-payment row (re-checked under the locks).
   */
  async delete(owner: OwnerContext, accountId: number, transactionId: number): Promise<void> {
    await mapDeadlock(() => this.#deletePair(owner, { id: transactionId, accountId }));
  }

  // One side only: the counterpart is neither locked, checked nor written.
  async #updateSide(owner: OwnerContext, transferId: number, ref: RowRef, edit: TransactionEdit): Promise<TransactionResponse> {
    return this.transactionRepository.manager.transaction(async (manager) => {
      const account = await lockAccount(manager, owner, ref.accountId);

      this.#assertLedger(account);
      assertNotArchived(account);

      const side = { ...ref, account, open: await this.#openStatement(manager, ref.accountId, edit.date !== undefined) };

      await this.#lockGroup(manager, transferId);

      const rows = await lockPairRows(manager, this.query, [ref]);

      return this.#write(manager, owner, await this.#reread(manager, transferId, side, rows), edit);
    });
  }

  async #updatePair(owner: OwnerContext, transferId: number, ref: RowRef, edit: TransactionEdit): Promise<TransactionResponse> {
    // Read before (outside) the write transaction: a plain read inside it would fix the REPEATABLE
    // READ snapshot before the locks, and the re-reads would miss what a waited-for write committed.
    const counterpartRef = await this.#findCounterpart(transferId, ref.id);

    return this.transactionRepository.manager.transaction(async (manager) => {
      const [side, other] = await this.#lockSides(manager, owner, [ref, counterpartRef], edit.date !== undefined);

      await this.#lockGroup(manager, transferId);

      const rows = await lockPairRows(manager, this.query, [ref, counterpartRef]);
      const edited = await this.#reread(manager, transferId, side, rows);
      const counterpart = await this.#reread(manager, transferId, other, rows);

      return this.#write(manager, owner, edited, edit, counterpart);
    });
  }

  // Both transactions first: the FK from them to the transfer row is `ON DELETE RESTRICT`.
  async #deletePair(owner: OwnerContext, ref: RowRef): Promise<void> {
    const transferId = await this.#findTransferId(ref);
    const counterpartRef = await this.#findCounterpart(transferId, ref.id);

    await this.transactionRepository.manager.transaction(async (manager) => {
      const [side, other] = await this.#lockSides(manager, owner, [ref, counterpartRef], false);

      await this.#lockGroup(manager, transferId);

      const rows = await lockPairRows(manager, this.query, [ref, counterpartRef]);

      const addressed = await this.#reread(manager, transferId, side, rows);
      const counterpart = await this.#reread(manager, transferId, other, rows);

      await assertNotBillPayment(this.paymentGenerated, owner, [addressed, counterpart]);
      assertDeletable(addressed, counterpart);

      await manager.getRepository(Transaction).delete({ id: In([ref.id, counterpartRef.id]) });
      await manager.getRepository(Transfer).delete({ id: transferId });
    });
  }

  async #findTransferId(ref: RowRef): Promise<number> {
    const row = await this.transactionRepository.findOneBy({ id: ref.id, accountId: ref.accountId });

    // Gone, or unlinked in the meantime.
    if (!row || row.transferId === null) {
      throw ownerNotFound();
    }

    return row.transferId;
  }

  async #findCounterpart(transferId: number, transactionId: number): Promise<RowRef> {
    const counterpart = await this.transactionRepository.findOne({ where: { transferId, id: Not(transactionId) } });

    if (!counterpart) {
      throw ownerNotFound();
    }

    return { id: counterpart.id, accountId: counterpart.accountId };
  }

  // Both account rows (ascending id), both checked, then the open statements: only the edited
  // side's (the first ref) is locked, and only for a date edit.
  async #lockSides(manager: EntityManager, owner: OwnerContext, refs: [RowRef, RowRef], editsDate: boolean): Promise<[Side, Side]> {
    const [edited, other] = refs;
    const accounts = await lockPairAccounts(manager, owner, [edited.accountId, other.accountId]);
    const locked = refs.map((ref) => accounts.get(ref.accountId) as Account) as [Account, Account];

    locked.forEach((account) => this.#assertLedger(account));
    locked.forEach((account) => assertNotArchived(account));

    return [
      { ...edited, account: locked[0], open: await this.#openStatement(manager, edited.accountId, editsDate) },
      { ...other, account: locked[1], open: await this.#openStatement(manager, other.accountId, false) },
    ];
  }

  #assertLedger(account: Account): void {
    if (!this.registry.get(account.type).carriesLedger) {
      throw ownerNotFound();
    }
  }

  async #openStatement(manager: EntityManager, accountId: number, lock: boolean): Promise<Reconciliation | null> {
    const open = await this.query.openStatement(accountId, manager);

    if (open && lock) {
      await lockStatement(manager, accountId, open.id);
    }

    return open;
  }

  // A row whose group row is gone is a data-integrity failure: the uniform 404, never a 500.
  async #lockGroup(manager: EntityManager, transferId: number): Promise<void> {
    if (!await lockTransfer(manager, transferId)) {
      throw ownerNotFound();
    }
  }

  async #reread(
    manager: EntityManager,
    transferId: number,
    side: Side,
    rows: Map<number, LockedTransaction>,
  ): Promise<LockedSide> {
    const locked = rows.get(side.id);
    const transaction = await manager.getRepository(Transaction).findOneBy({ id: side.id, accountId: side.accountId });

    if (!locked || !transaction) {
      throw ownerNotFound();
    }

    if (transaction.transferId !== transferId) {
      throw concurrentUpdate();
    }

    return { ...side, locked, transaction };
  }

  // The checks of the edited side (403, then its own lock matrix), the mirror, then the edit.
  async #write(
    manager: EntityManager,
    owner: OwnerContext,
    edited: LockedSide,
    edit: TransactionEdit,
    counterpart?: LockedSide,
  ): Promise<TransactionResponse> {
    const paymentGenerated = await this.paymentGenerated.isPaymentGenerated(owner, edited.id);

    assertMayEdit(owner, paymentGenerated);
    assertEditAllowed(edited.locked, edited.open, edit);

    if (counterpart) {
      await this.#mirror(manager, edited.locked, counterpart, edit.amount as bigint);
    }

    const kind = await applyEdit(manager, edited.account, edited.transaction, edited.locked, edited.open, edit);

    const saved = await manager.getRepository(Transaction).save(edited.transaction);
    return savedTransactionResponse({ counterpartQuery: this.counterpartQuery, billLinks: this.billLinks }, manager, owner, { account: edited.account, transaction: saved, paymentGenerated, categoryKind: kind });
  }

  // Decided on the amount re-read under the locks: an unchanged one writes nothing (even a cleared counterpart).
  async #mirror(manager: EntityManager, edited: LockedTransaction, counterpart: LockedSide, amount: bigint): Promise<void> {
    if (amount === edited.amount) {
      return;
    }

    if (cleared(counterpart.locked, counterpart.open)) {
      throw transferCounterpartCleared();
    }

    counterpart.transaction.amount = -amount;
    await manager.getRepository(Transaction).save(counterpart.transaction);
    await syncBillPaymentAmount(manager, [edited.id, counterpart.id], amount);
  }
}
