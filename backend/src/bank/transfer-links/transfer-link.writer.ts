import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Not, type EntityManager, type Repository } from 'typeorm';
import { accountOwnerWhere } from '../account-fields.js';
import { transactionNotFoundInBody, transferAmountMismatch } from '../body-reference-errors.js';
import { CounterpartTransactionResolver, type TransactionRef } from './counterpart-transaction.resolver.js';
import type { OwnerContext } from '../../core/owner/owner-context.js';
import { ownerNotFound } from '../../core/validation/parse-id.js';
import { Account } from '../entities/account.entity.js';
import { Transaction } from '../entities/transaction.entity.js';
import { Transfer } from '../entities/transfer.entity.js';
import { concurrentUpdate, mapDeadlock } from '../reconciliations/reconciliation-conflicts.js';
import { assertNotArchived } from '../reconciliations/reconciliation-guards.js';
import { ReconciliationQuery, type LockedTransaction } from '../reconciliations/reconciliation.query.js';
import { PaymentGeneratedQuery } from '../transactions/payment-generated.query.js';
import { categoryKindOf, statementOf } from '../transactions/transaction-edit-rules.js';
import { PROVIDER_EXPENSE_TYPE, serializeTransaction } from '../transactions/transaction-response.js';
import { transactionNotLinkable, transactionNotLinked } from '../transfers/transfer-conflicts.js';
import { TransferCounterpartQuery } from '../transfers/transfer-counterpart.query.js';
import { lockPairAccounts, lockPairRows, lockTransfer } from '../transfers/transfer-locks.js';
import type { CreatedTransferResponse, TransferResponse, TransferSideResponse } from '../transfers/transfer-response.js';

/** One side of a link: its row and the account it lives on. */
interface LinkSide {
  transaction: Transaction;
  account: Account;
}

/**
 * Links two existing transactions as one transfer, or unlinks a transfer back into two plain rows
 * (lazy `BankModule`). Each operation is one DB transaction taking #184's lock order: **both
 * account rows in ascending account id** (the path account `FOR UPDATE`, the counterpart account
 * share-locked on link; both `FOR UPDATE` on unlink) → the **`bank_transfers` row** (unlink only;
 * a link inserts it) → the **transaction rows in ascending transaction id**. Every lookup that
 * picks what to lock is an unlocked pre-read made before (outside) the write transaction, and every
 * rule is re-checked under the locks. Only `transfer_id` (and the `bank_transfers` row) is written:
 * amounts, dates, descriptions, notes, counterparties and statement ticks stay untouched. A rejected request writes
 * nothing.
 */
@Injectable()
export class TransferLinkWriter {
  private readonly transactionRepository: Repository<Transaction>;
  private readonly resolver: CounterpartTransactionResolver;
  private readonly paymentGenerated: PaymentGeneratedQuery;
  private readonly query: ReconciliationQuery;
  private readonly counterpartQuery: TransferCounterpartQuery;

  /**
   * @param {Repository<Transaction>} transactionRepository - The transaction repository (its manager opens the write transaction).
   * @param {CounterpartTransactionResolver} resolver - The counterpart lookup, account locks and rules.
   * @param {PaymentGeneratedQuery} paymentGenerated - The owner-scoped payment-generated lookup.
   * @param {ReconciliationQuery} query - The transaction row lock.
   * @param {TransferCounterpartQuery} counterpartQuery - The transfer counterpart lookup of the response.
   */
  constructor(
  @InjectRepository(Transaction) transactionRepository: Repository<Transaction>,
    resolver: CounterpartTransactionResolver,
    paymentGenerated: PaymentGeneratedQuery,
    query: ReconciliationQuery,
    counterpartQuery: TransferCounterpartQuery,
  ) {
    this.transactionRepository = transactionRepository;
    this.resolver = resolver;
    this.paymentGenerated = paymentGenerated;
    this.query = query;
    this.counterpartQuery = counterpartQuery;
  }

  /**
   * Links the path row to the named counterpart as a new transfer (the negative row is the source).
   * @param {OwnerContext} owner - The resolved owner.
   * @param {number} accountId - The path account id.
   * @param {number} transactionId - The path transaction id.
   * @param {number} counterpartId - The body's `counterpart_transaction_id`.
   * @returns {Promise<CreatedTransferResponse>} The new transfer with both sides.
   * @throws {NotFoundException} The uniform 404 (path account or row not found, `provider_expense` path account).
   * @throws {UnprocessableEntityException} 422 `TRANSACTION_NOT_FOUND`, `TRANSFER_SAME_ACCOUNT`,
   *   `CURRENCY_MISMATCH`, `TRANSFER_AMOUNT_MISMATCH`.
   * @throws {ConflictException} 409 `ACCOUNT_ARCHIVED`, `TRANSACTION_NOT_LINKABLE`, `CONCURRENT_UPDATE`.
   */
  async link(owner: OwnerContext, accountId: number, transactionId: number, counterpartId: number): Promise<CreatedTransferResponse> {
    // Outside the write transaction: a plain read inside it would fix the REPEATABLE READ snapshot
    // before the locks. The path checks come first, so a stranger never learns about the counterpart.
    await this.#findPathAccount(owner, accountId);
    await this.#findRow({ id: transactionId, accountId });
    const counterpartRef = await this.resolver.locate(owner, counterpartId);

    return mapDeadlock(() => this.transactionRepository.manager.transaction(async (manager) => {
      const locked = await this.resolver.lockAccounts(manager, owner, accountId, counterpartRef.accountId);

      assertLedgerPath(locked.path);

      const counterpartAccount = this.resolver.check(locked.path, locked.counterpart);
      const rows = await lockPairRows(manager, this.query, [{ id: transactionId, accountId }, counterpartRef]);
      const [self, other] = lockedPair(rows, transactionId, counterpartRef.id);

      if (self.amount !== -other.amount) {
        throw transferAmountMismatch();
      }

      assertNotArchived(locked.path);
      await this.#assertLinkable(owner, self, other);

      return this.#writeLink(manager, owner, [
        { id: transactionId, account: locked.path },
        { id: counterpartRef.id, account: counterpartAccount },
      ]);
    }));
  }

  /**
   * Unlinks the transfer the path row is one side of: both rows lose their `transfer_id` and the
   * `bank_transfers` row is deleted. Allowed on archived accounts and on ticked or cleared rows.
   * @param {OwnerContext} owner - The resolved owner.
   * @param {number} accountId - The path account id.
   * @param {number} transactionId - The path transaction id.
   * @returns {Promise<void>}
   * @throws {NotFoundException} The uniform 404 when a part of the transfer is not found.
   * @throws {ConflictException} 409 `TRANSACTION_NOT_LINKABLE` (bill payment), `TRANSACTION_NOT_LINKED`,
   *   `CONCURRENT_UPDATE`.
   */
  async unlink(owner: OwnerContext, accountId: number, transactionId: number): Promise<void> {
    const ref = { id: transactionId, accountId };

    await this.#findPathAccount(owner, accountId);
    const row = await this.#findRow(ref);

    await this.#assertNotPaymentGenerated(owner, row.id);

    if (row.transferId === null) {
      throw transactionNotLinked();
    }

    const transferId = row.transferId;
    const counterpartRef = await this.#findCounterpart(transferId, row.id);

    await mapDeadlock(() => this.transactionRepository.manager.transaction(async (manager) => {
      await lockPairAccounts(manager, owner, [accountId, counterpartRef.accountId]);
      const transfer = await lockTransfer(manager, transferId);
      const rows = await lockPairRows(manager, this.query, [ref, counterpartRef]);

      // Re-checked under the locks: the row may have become a bill payment since the pre-read.
      await this.#assertNotPaymentGenerated(owner, ref.id);
      assertStillLinked(rows.get(ref.id), rows.get(counterpartRef.id), transferId, transfer !== null);

      await manager.getRepository(Transaction).update({ id: In([ref.id, counterpartRef.id]) }, { transferId: null });
      await manager.getRepository(Transfer).delete({ id: transferId });
    }));
  }

  // Owner-scoped, unlocked: a miss or a `provider_expense` account (it carries a ledger, but never
  // a transfer) is the uniform 404.
  async #findPathAccount(owner: OwnerContext, accountId: number): Promise<void> {
    const account = await this.transactionRepository.manager.getRepository(Account)
      .findOneBy({ ...accountOwnerWhere(owner), id: accountId });

    if (!account) {
      throw ownerNotFound();
    }

    assertLedgerPath(account);
  }

  async #findRow(ref: TransactionRef): Promise<Transaction> {
    const row = await this.transactionRepository.findOneBy({ id: ref.id, accountId: ref.accountId });

    if (!row) {
      throw ownerNotFound();
    }

    return row;
  }

  async #findCounterpart(transferId: number, transactionId: number): Promise<TransactionRef> {
    const counterpart = await this.transactionRepository.findOne({ where: { transferId, id: Not(transactionId) } });

    if (!counterpart) {
      throw ownerNotFound();
    }

    return { id: counterpart.id, accountId: counterpart.accountId };
  }

  // A bill payment's path row is never linked nor unlinked: 409 `payment_generated`, side `self`.
  async #assertNotPaymentGenerated(owner: OwnerContext, transactionId: number): Promise<void> {
    if (await this.paymentGenerated.isPaymentGenerated(owner, transactionId)) {
      throw transactionNotLinkable('payment_generated', 'self');
    }
  }

  // Bill payments first (the user then sees "bill payment", not "already linked"), self before counterpart.
  async #assertLinkable(owner: OwnerContext, self: LockedTransaction, other: LockedTransaction): Promise<void> {
    await this.#assertNotPaymentGenerated(owner, self.id);

    if (await this.paymentGenerated.isPaymentGenerated(owner, other.id)) {
      throw transactionNotLinkable('payment_generated', 'counterpart');
    }

    if (self.transferId !== null) {
      throw transactionNotLinkable('already_linked', 'self');
    }

    if (other.transferId !== null) {
      throw transactionNotLinkable('already_linked', 'counterpart');
    }
  }

  async #writeLink(
    manager: EntityManager,
    owner: OwnerContext,
    sides: Array<{ id: number; account: Account }>,
  ): Promise<CreatedTransferResponse> {
    const transfers = manager.getRepository(Transfer);
    const { id } = await transfers.save(transfers.create({}));
    const transactions = manager.getRepository(Transaction);

    await transactions.update({ id: In(sides.map((side) => side.id)) }, { transferId: id });

    const written: LinkSide[] = [];

    for (const side of sides) {
      written.push({ transaction: await transactions.findOneBy({ id: side.id }) as Transaction, account: side.account });
    }

    const counterparts = await this.counterpartQuery.counterparts(owner, written.map((side) => side.transaction), manager);
    const [source, destination] = [...written].sort((a, b) => (a.transaction.amount < b.transaction.amount ? -1 : 1));

    return {
      transfer: {
        id,
        source: await serializeSide(manager, source, counterparts),
        destination: await serializeSide(manager, destination, counterparts),
      },
    };
  }
}

function assertLedgerPath(account: Account): void {
  if (account.type === PROVIDER_EXPENSE_TYPE) {
    throw ownerNotFound();
  }
}

// The rows as re-read under their locks: a path row gone is the 404, a counterpart gone the 422.
function lockedPair(rows: Map<number, LockedTransaction>, selfId: number, otherId: number): [LockedTransaction, LockedTransaction] {
  const self = rows.get(selfId);
  const other = rows.get(otherId);

  if (!self) {
    throw ownerNotFound();
  }

  if (!other) {
    throw transactionNotFoundInBody();
  }

  return [self, other];
}

// Re-checked under the locks: unlinked meanwhile → 409 not linked; relinked, orphaned or the
// transfer row gone otherwise → 409 concurrent update.
function assertStillLinked(
  self: LockedTransaction | undefined,
  other: LockedTransaction | undefined,
  transferId: number,
  transferFound: boolean,
): void {
  if (!self) {
    throw ownerNotFound();
  }

  if (self.transferId === null) {
    throw transactionNotLinked();
  }

  if (!transferFound || self.transferId !== transferId || other?.transferId !== transferId) {
    throw concurrentUpdate();
  }
}

// A linked row was just checked as not payment-generated.
async function serializeSide(
  manager: EntityManager,
  side: LinkSide,
  counterparts: Map<number, TransferResponse | null>,
): Promise<TransferSideResponse> {
  const statement = await statementOf(manager, side.transaction);
  const transfer = counterparts.get(side.transaction.id) as TransferResponse;

  const kind = await categoryKindOf(manager, side.transaction);

  return serializeTransaction(side.transaction, side.account, false, statement, kind, transfer) as TransferSideResponse;
}
