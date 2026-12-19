import { BillPaymentWriter, type PaymentTarget } from '../../../../src/bank/bills/bill-payment.writer.js';
import type { PaymentCommand } from '../../../../src/bank/bills/payment-body.js';
import { Account } from '../../../../src/bank/entities/account.entity.js';
import { ProviderBill } from '../../../../src/bank/entities/provider-bill.entity.js';
import { Reconciliation } from '../../../../src/bank/entities/reconciliation.entity.js';
import { Transaction } from '../../../../src/bank/entities/transaction.entity.js';
import { Transfer } from '../../../../src/bank/entities/transfer.entity.js';

// Shared by the `BillPaymentWriter` unit specs (`bill-payment.writer`, `bill-payment.writer.undo-locks`).

/** A debt occurrence of source account 3. */
export const TARGET: PaymentTarget = { sourceAccountId: 3, billId: null, providerBillId: null, nominal: '2026-01-10', label: 'Loan', currency: 'BRL' };
/** A paid command, from paying account 9, recording the charge. */
export const PAID: Extract<PaymentCommand, { status: 'paid' }> = { status: 'paid', paidOn: '2026-01-12', amount: 1000n, payingAccountId: 9, recordCharge: true };

// A fake transactional manager: writes are staged and only "committed" into `committed` when the
// work resolves; a write numbered `failOn` throws, as MySQL would, and nothing is committed.
// `lockedBill` is what the locked bill read inside the transaction finds; `resolve` stands in for
// the paying-account re-check.
/**
 * @param {number} failOn - The number of the write that throws, if any.
 * @param {Error} error - The error that write throws.
 * @returns {object} A `BillPaymentWriter` on the fake manager, plus the committed writes, the lock
 * order and the read and re-check doubles.
 */
export function fakeDatabase(failOn?: number, error: Error = new Error('write failed')) {
  const committed: Array<{ entity: string; row: Record<string, unknown> }> = [];
  let writes = 0;
  let nextId = 100;
  const findOneBy = jest.fn(async () => null);
  const order: string[] = [];
  const findOne = jest.fn(async (options?: unknown): Promise<ProviderBill | null> => {
    const kind = (options as { where: { kind: ProviderBill['kind'] } }).where.kind;

    return Object.assign(new ProviderBill(), kind === 'recurring'
      ? { id: 7, kind, chargeFrequency: 'monthly', dueDay: 10, billsFrom: '2026-01-01', showInCalendar: true }
      : { id: 7, kind, dueDate: '2026-01-10' });
  });
  const findProvider = jest.fn(async (_options?: unknown): Promise<Account | null> => Object.assign(new Account(), { id: 3, archivedAt: null }));
  const resolve = jest.fn(async () => {
    order.push('paying');
    return {};
  });
  // The statement and row locks of an undo: no open statement and no linked row by default.
  const reconciliation = {
    openStatement: jest.fn(async (_accountId: number, _manager?: unknown): Promise<Partial<Reconciliation> | null> => null),
    lockTransactions: jest.fn(async (_manager: unknown, _accountId: number, _ids: number[]): Promise<Array<{ id: number; reconciliationId: number | null }>> => []),
  };
  // The undo's plain read of the pair rows' `transfer_id` (none by default: an unlinked payment).
  const findTransactions = jest.fn(async (_options?: unknown): Promise<Array<{ id: number; transferId: number | null }>> => []);
  const lockTransferRead = jest.fn(async (options?: unknown) => Object.assign(new Transfer(), { id: (options as { where: { id: number } }).where.id }));
  const lockStatementRead = jest.fn(async (options?: unknown) => Object.assign(new Reconciliation(), { id: (options as { where: { id: number } }).where.id }));

  const transaction = async <R>(work: (manager: unknown) => Promise<R>): Promise<R> => {
    const staged: typeof committed = [];
    const manager = {
      getRepository: (entity: unknown) => ({
        findOne: (options: unknown) => {
          if (entity === ProviderBill) {
            order.push('bill');
            return findOne(options);
          }

          if (entity === Account) {
            order.push('provider');
            return findProvider(options);
          }

          if (entity === Reconciliation) {
            order.push('statement');
            return lockStatementRead(options);
          }

          if (entity === Transfer) {
            order.push('transfer');
            return lockTransferRead(options);
          }

          return Promise.reject(new Error('unexpected read'));
        },
        find: (options: unknown) => {
          if (entity === Transaction) {
            return findTransactions(options);
          }

          return Promise.reject(new Error('unexpected read'));
        },
        create: (fields: Record<string, unknown>) => ({ ...fields }),
        save: async (row: Record<string, unknown>) => {
          writes += 1;
          if (writes === failOn) throw error;
          const saved = { ...row, id: nextId++ };
          staged.push({ entity: entity === Transaction ? 'transaction' : entity === Transfer ? 'transfer' : 'payment', row: saved });
          return saved;
        },
        delete: async (where: Record<string, unknown>) => {
          writes += 1;
          if (writes === failOn) throw error;
          staged.push({ entity: entity === Transaction ? 'delete-transactions' : entity === Transfer ? 'delete-transfer' : 'delete-payment', row: where });
          return { affected: 1 };
        },
      }),
    };
    const result = await work(manager);
    committed.push(...staged);
    return result;
  };

  const repository = { findOneBy, manager: { transaction } };

  return { writer: new BillPaymentWriter(repository as never, { resolve } as never, reconciliation as never), committed, reconciliation, lockStatementRead, findTransactions, lockTransferRead, findOneBy, findOne, findProvider, resolve, order };
}
