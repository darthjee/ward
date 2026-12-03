import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { EntityManager, Repository } from 'typeorm';
import { AccountTypeRegistry } from './account-types/account-type.registry.js';
import { Transaction } from './entities/transaction.entity.js';
import { PaymentGeneratedQuery } from './payment-generated.query.js';
import { mapDeadlock, transactionCleared } from './reconciliation-conflicts.js';
import { assertNotArchived, lockAccount, lockStatement } from './reconciliation-guards.js';
import { ReconciliationQuery, type LockedTransaction } from './reconciliation.query.js';
import { applyEdit, assertEditAllowed, assertMayEdit, cleared, statementOf, type TransactionEdit } from './transaction-edit-rules.js';
import { serializeTransaction, type TransactionResponse } from './transaction-response.js';
import { TransferCounterpartQuery } from './transfer-counterpart.query.js';
import type { OwnerContext } from '../core/owner-context.js';
import { ownerNotFound } from '../core/parse-id.js';

export type { TransactionEdit } from './transaction-edit-rules.js';

/**
 * The locked transaction PATCH and DELETE (lazy `BankModule`). One DB transaction takes the lock
 * order account row, then (for a date edit) the open statement row, then the transaction row, and
 * applies the lock matrix of `docs/agents/modules/bank/reconciliation.md` (*Lock matrix*): the amount and the date
 * of a cleared row (linked to a finished statement) are frozen, a ticked row moved out of its
 * statement's range is unticked, and a cleared row cannot be deleted. A request rejected by a
 * lock applies nothing.
 */
@Injectable()
export class TransactionWriter {
  private readonly transactionRepository: Repository<Transaction>;
  private readonly paymentGenerated: PaymentGeneratedQuery;
  private readonly query: ReconciliationQuery;
  private readonly registry: AccountTypeRegistry;
  private readonly counterpartQuery: TransferCounterpartQuery;

  /**
   * @param {Repository<Transaction>} transactionRepository - The transaction repository (its manager opens the write transaction).
   * @param {PaymentGeneratedQuery} paymentGenerated - The owner-scoped payment-generated lookup.
   * @param {ReconciliationQuery} query - The statement lookups and the row lock.
   * @param {AccountTypeRegistry} registry - The account type handlers.
   * @param {TransferCounterpartQuery} counterpartQuery - The batched transfer counterpart lookup.
   */
  constructor(
  @InjectRepository(Transaction) transactionRepository: Repository<Transaction>,
    paymentGenerated: PaymentGeneratedQuery,
    query: ReconciliationQuery,
    registry: AccountTypeRegistry,
    counterpartQuery: TransferCounterpartQuery,
  ) {
    this.transactionRepository = transactionRepository;
    this.paymentGenerated = paymentGenerated;
    this.query = query;
    this.registry = registry;
    this.counterpartQuery = counterpartQuery;
  }

  /**
   * Edits a transaction under the locks.
   * @param {OwnerContext} owner - The resolved owner.
   * @param {number} accountId - The account id.
   * @param {number} transactionId - The transaction id.
   * @param {TransactionEdit} edit - The validated fields.
   * @returns {Promise<TransactionResponse>} The updated transaction, with its statement and transfer link.
   * @throws {NotFoundException} The uniform 404 when not found in this owned account.
   * @throws {ConflictException} 409 `ACCOUNT_ARCHIVED`, `TRANSACTION_CLEARED`, `CONCURRENT_UPDATE`.
   * @throws {ForbiddenException} The uniform 403 when an organization `user` edits a payment-generated transaction.
   */
  async update(owner: OwnerContext, accountId: number, transactionId: number, edit: TransactionEdit): Promise<TransactionResponse> {
    return mapDeadlock(() => this.transactionRepository.manager.transaction(async (manager) => {
      const { account, open } = await this.#lockUpTo(manager, owner, accountId, edit.date !== undefined);
      const locked = await this.#lockRow(manager, account.id, transactionId);
      const repository = manager.getRepository(Transaction);
      const transaction = await repository.findOneBy({ id: transactionId, accountId: account.id });

      if (!transaction) {
        throw ownerNotFound();
      }

      const paymentGenerated = await this.paymentGenerated.isPaymentGenerated(owner, transaction.id);

      assertMayEdit(owner, paymentGenerated);
      assertEditAllowed(locked, open, edit);
      applyEdit(account, transaction, locked, open, edit);

      const saved = await repository.save(transaction);

      const statement = await statementOf(manager, saved);
      const counterparts = await this.counterpartQuery.counterparts(owner, [saved], manager);

      return serializeTransaction(saved, account, paymentGenerated, statement, counterparts.get(saved.id) ?? null);
    }));
  }

  /**
   * Hard-deletes a transaction under the locks.
   * @param {OwnerContext} owner - The resolved owner.
   * @param {number} accountId - The account id.
   * @param {number} transactionId - The transaction id.
   * @returns {Promise<void>}
   * @throws {NotFoundException} The uniform 404 when not found in this owned account.
   * @throws {ConflictException} 409 `ACCOUNT_ARCHIVED`, `TRANSACTION_CLEARED`, `CONCURRENT_UPDATE`.
   */
  async delete(owner: OwnerContext, accountId: number, transactionId: number): Promise<void> {
    await mapDeadlock(() => this.transactionRepository.manager.transaction(async (manager) => {
      const { account, open } = await this.#lockUpTo(manager, owner, accountId, false);
      const locked = await this.#lockRow(manager, account.id, transactionId);

      if (cleared(locked, open)) {
        throw transactionCleared();
      }

      await manager.getRepository(Transaction).delete({ id: transactionId, accountId: account.id });
    }));
  }

  // The account row, then the open statement row (when asked), in the fixed lock order.
  async #lockUpTo(manager: EntityManager, owner: OwnerContext, accountId: number, withStatement: boolean) {
    const account = await lockAccount(manager, owner, accountId);

    if (!this.registry.get(account.type).carriesLedger) {
      throw ownerNotFound();
    }

    assertNotArchived(account);

    const open = await this.query.openStatement(account.id, manager);

    if (open && withStatement) {
      await lockStatement(manager, account.id, open.id);
    }

    return { account, open };
  }

  async #lockRow(manager: EntityManager, accountId: number, transactionId: number): Promise<LockedTransaction> {
    const [locked] = await this.query.lockTransactions(manager, accountId, [transactionId]);

    if (!locked) {
      throw ownerNotFound();
    }

    return locked;
  }
}
