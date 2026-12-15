import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, IsNull, type EntityManager, type Repository } from 'typeorm';
import { occurrenceAlreadyPaid } from './bill-conflicts.js';
import { lockPaymentAccounts, lockPaymentRows } from './bill-payment-undo-locks.js';
import { assertUndoable } from './bill-payment-undo.js';
import type { PaymentCommand } from './payment-body.js';
import { paymentDescription } from './payment-description.js';
import type { OwnerContext } from '../../core/owner/owner-context.js';
import { ownerNotFound } from '../../core/validation/parse-id.js';
import { PayingAccountResolver } from '../accounts/paying-account.resolver.js';
import { Account } from '../entities/account.entity.js';
import { BillPayment } from '../entities/bill-payment.entity.js';
import { ProviderBill } from '../entities/provider-bill.entity.js';
import { Transaction } from '../entities/transaction.entity.js';
import { Transfer } from '../entities/transfer.entity.js';
import { isMysqlError, MYSQL_DUPLICATE_ENTRY } from '../mysql-errors.js';
import { isProviderBillOccurrence } from '../provider-bills/provider-bill.schedule.js';
import { mapDeadlock } from '../reconciliations/reconciliation-conflicts.js';
import { ReconciliationQuery } from '../reconciliations/reconciliation.query.js';

/** The occurrence a payment is recorded for. */
export interface PaymentTarget {
  /** The debt / provider account (a one-off's provider). */
  sourceAccountId: number;
  /** Set for one-off bills only. */
  billId: number | null;
  /** The provider's recurring bill (derived provider payments); `null` for debts and one-offs. */
  providerBillId: number | null;
  /** The nominal due date (the payment key of a derived occurrence). */
  nominal: string;
  /** The bill description, or the source account's name (for the transactions' description). */
  label: string;
  /** The source account's currency (the paying account must match it). */
  currency: string;
}

/**
 * The atomic writes of a bill payment (lazy `BankModule`): the
 * `bank_bill_payments` row and the ledger transactions it creates are written
 * — and undone — in **one** DB transaction, so a failure saves none of them.
 * The ledger entries are ordinary transactions: a provider charge (negative,
 * unsent) feeds the accountant hand-off like any hand-entered charge.
 *
 * The caller's checks run before the transaction (for the public check
 * order); the ones a concurrent request could invalidate are repeated inside
 * it, under row locks, always in the order provider (share) → provider bill
 * (`FOR UPDATE`, the same lock `BillService` takes to edit / delete it, so the
 * two serialize) → paying account (share): the provider is share-locked first
 * because the inserts below take that lock on their parent rows anyway, and
 * locking the bill first would invert against a bill `PATCH`.
 */
@Injectable()
export class BillPaymentWriter {
  private readonly paymentRepository: Repository<BillPayment>;
  private readonly payingAccounts: PayingAccountResolver;
  private readonly reconciliation: ReconciliationQuery;

  /**
   * @param {Repository<BillPayment>} paymentRepository - The bill payment repository.
   * @param {PayingAccountResolver} payingAccounts - Re-validates the paying account inside the transaction.
   * @param {ReconciliationQuery} reconciliation - The statement lookups and row locks of an undo.
   */
  constructor(
  @InjectRepository(BillPayment) paymentRepository: Repository<BillPayment>,
    payingAccounts: PayingAccountResolver,
    reconciliation: ReconciliationQuery,
  ) {
    this.paymentRepository = paymentRepository;
    this.payingAccounts = payingAccounts;
    this.reconciliation = reconciliation;
  }

  /**
   * @param {PaymentTarget} target - The occurrence.
   * @returns {Promise<BillPayment | null>} Its payment row, if any.
   */
  async find(target: Pick<PaymentTarget, 'sourceAccountId' | 'billId' | 'providerBillId' | 'nominal'>): Promise<BillPayment | null> {
    if (target.providerBillId !== null) {
      return this.paymentRepository.findOneBy({ providerBillId: target.providerBillId, dueDate: target.nominal });
    }

    return this.paymentRepository.findOneBy(
      target.billId === null
        ? { sourceAccountId: target.sourceAccountId, billId: IsNull(), providerBillId: IsNull(), dueDate: target.nominal }
        : { billId: target.billId },
    );
  }

  /**
   * Records a payment or a skip. `paid` writes a payment (+) on the source
   * account, a withdrawal (−) on the paying account (the two share one `bank_transfers` row) and, when asked,
   * a charge (−) on the source outside the group, all dated `paid_on`; `skipped` writes only the row.
   * @param {OwnerContext} owner - The resolved owner (for the paying-account re-check).
   * @param {PaymentTarget} target - The occurrence.
   * @param {PaymentCommand} command - The validated request.
   * @returns {Promise<BillPayment>} The new payment row.
   * @throws {NotFoundException} 404 when the one-off bill is gone (or moved) by the time of the write.
   * @throws {UnprocessableEntityException} 422 when the paying account no longer qualifies (e.g. archived meanwhile).
   * @throws {ConflictException} 409 when the occurrence already has a payment (also on a race).
   */
  async record(owner: OwnerContext, target: PaymentTarget, command: PaymentCommand): Promise<BillPayment> {
    if (await this.find(target)) {
      throw occurrenceAlreadyPaid();
    }

    try {
      return await this.paymentRepository.manager.transaction(async (manager) => {
        await this.#recheck(manager, owner, target, command);
        return this.#write(manager, target, command);
      });
    } catch (error) {
      if (isMysqlError(error, MYSQL_DUPLICATE_ENTRY)) {
        throw occurrenceAlreadyPaid();
      }

      throw error;
    }
  }

  /**
   * Undoes a payment: deletes the transactions it created that still exist
   * (even a charge already sent to the accountant), then the transfer row of a linked pair, then the row. One DB
   * transaction takes the account rows (ascending id), the open statements, the transfer row, then the linked
   * transaction rows, and re-checks the archived rule under those locks.
   * @param {BillPayment} payment - The payment row.
   * @returns {Promise<void>}
   * @throws {NotFoundException} 404 for a skip on an archived source.
   * @throws {ConflictException} 409 `ACCOUNT_ARCHIVED`; `TRANSACTION_CLEARED` when any linked transaction
   *   belongs to a finished reconciliation (nothing is deleted); `CONCURRENT_UPDATE` on a deadlock.
   */
  async remove(payment: BillPayment): Promise<void> {
    const ids = [payment.paymentTransactionId, payment.withdrawalTransactionId, payment.chargeTransactionId]
      .filter((id): id is number => id !== null);

    await mapDeadlock(() => this.paymentRepository.manager.transaction(async (manager) => {
      const accounts = await lockPaymentAccounts(manager, payment);
      const source = accounts.get(payment.sourceAccountId);

      if (!source) {
        throw ownerNotFound();
      }

      assertUndoable(payment, source, accounts.get(payment.payingAccountId ?? 0) ?? null);
      const transferId = await lockPaymentRows(manager, this.reconciliation, payment);

      if (ids.length > 0) {
        await manager.getRepository(Transaction).delete({ id: In(ids) });
      }

      // The FK is ON DELETE RESTRICT: the transfer row goes after its transactions.
      if (transferId !== null) {
        await manager.getRepository(Transfer).delete({ id: transferId });
      }

      await manager.getRepository(BillPayment).delete({ id: payment.id });
    }));
  }

  async #recheck(manager: EntityManager, owner: OwnerContext, target: PaymentTarget, command: PaymentCommand): Promise<void> {
    if (target.billId !== null || target.providerBillId !== null) {
      await this.#lockProviderBill(manager, target);
    }

    if (command.status === 'paid') {
      await this.payingAccounts.resolve(owner, command.payingAccountId, target.currency, manager);
    }
  }

  async #lockProviderBill(manager: EntityManager, target: PaymentTarget): Promise<void> {
    const provider = await manager.getRepository(Account).findOne({
      where: { id: target.sourceAccountId },
      lock: { mode: 'pessimistic_read' },
    });
    const bill = await manager.getRepository(ProviderBill).findOne({
      where: {
        id: (target.providerBillId ?? target.billId) as number,
        providerAccountId: target.sourceAccountId,
        kind: target.providerBillId === null ? 'one_off' : 'recurring',
      },
      lock: { mode: 'pessimistic_write' },
    });

    if (!provider || !bill || !isProviderBillOccurrence(bill, provider, target.nominal)) {
      throw ownerNotFound();
    }
  }

  async #write(manager: EntityManager, target: PaymentTarget, command: PaymentCommand): Promise<BillPayment> {
    const payments = manager.getRepository(BillPayment);
    const row = payments.create({
      sourceAccountId: target.sourceAccountId,
      billId: target.billId,
      providerBillId: target.providerBillId,
      dueDate: target.nominal,
      status: command.status,
      paidOn: null,
      amount: null,
      payingAccountId: null,
      paymentTransactionId: null,
      withdrawalTransactionId: null,
      chargeTransactionId: null,
    });

    if (command.status === 'paid') {
      const entry = this.#entryWriter(manager, command.paidOn, paymentDescription(target.label, target.nominal));
      // The payment (+) and the withdrawal (−) are one linked pair; the charge stays outside the group.
      const { id: transferId } = await manager.getRepository(Transfer).save(new Transfer());
      Object.assign(row, {
        paidOn: command.paidOn,
        amount: command.amount,
        payingAccountId: command.payingAccountId,
        paymentTransactionId: await entry(target.sourceAccountId, command.amount, transferId),
        withdrawalTransactionId: await entry(command.payingAccountId, -command.amount, transferId),
        chargeTransactionId: command.recordCharge ? await entry(target.sourceAccountId, -command.amount, null) : null,
      });
    }

    return payments.save(row);
  }

  #entryWriter(
    manager: EntityManager,
    date: string,
    description: string,
  ): (accountId: number, amount: bigint, transferId: number | null) => Promise<number> {
    const transactions = manager.getRepository(Transaction);

    return async (accountId, amount, transferId) => {
      const saved = await transactions.save(transactions.create({
        accountId,
        date,
        amount,
        description,
        notes: null,
        sentToAccountantAt: null,
        transferId,
      }));

      return saved.id;
    };
  }
}
