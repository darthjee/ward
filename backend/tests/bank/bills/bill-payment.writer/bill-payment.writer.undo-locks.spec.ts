import { ConflictException, NotFoundException } from '@nestjs/common';
import { Account } from '../../../../src/bank/entities/account.entity.js';
import { BillPayment } from '../../../../src/bank/entities/bill-payment.entity.js';
import { ErrorCodes } from '../../../../src/core/http/error-codes.js';
import { fakeDatabase } from '../../../support/bank/bills/bill-payment-writer.fake-database.js';
import { mysqlError } from '../../../support/bank/in-memory/in-memory-where.js';

// `BillPaymentWriter#remove` under the reconciliation locks, on the fake manager of
// `support/bills/bill-payment-writer.fake-database.ts`.

describe('BillPaymentWriter', () => {
  describe('undo under the reconciliation locks', () => {
    // Source 9 and paying 3 (reversed on purpose): every lock must still go in ascending id order.
    const paid = () => Object.assign(new BillPayment(), {
      id: 5, sourceAccountId: 9, status: 'paid', payingAccountId: 3, paymentTransactionId: 11, withdrawalTransactionId: 10, chargeTransactionId: 12,
    });
    const codeOf = async (promise: Promise<unknown>): Promise<unknown> => {
      try {
        await promise;
      } catch (error) {
        return (error as ConflictException).getResponse();
      }
      throw new Error('expected a rejection');
    };

    it('locks the accounts, then the open statements, then the rows, each in ascending id order', async () => {
      const { writer, findProvider, reconciliation, lockStatementRead, order } = fakeDatabase();
      reconciliation.openStatement.mockImplementation(async (accountId: number) => ({ id: accountId * 10 }));

      await writer.remove(paid());

      expect(findProvider.mock.calls.map(([options]) => (options as { where: { id: number }; lock: { mode: string } }))).toEqual([
        { where: { id: 3 }, lock: { mode: 'pessimistic_write' } },
        { where: { id: 9 }, lock: { mode: 'pessimistic_write' } },
      ]);
      expect(reconciliation.openStatement.mock.calls.map(([accountId]) => accountId)).toEqual([3, 9]);
      expect(lockStatementRead.mock.calls.map(([options]) => (options as { where: { id: number } }).where.id)).toEqual([30, 90]);
      expect(reconciliation.lockTransactions.mock.calls.map(([, accountId, ids]) => [accountId, ids])).toEqual([[3, [10]], [9, [11, 12]]]);
      expect(order).toEqual(['provider', 'provider', 'statement', 'statement']);
    });

    it('locks the transfer row after the statements and before the transaction rows, then deletes it after the transactions', async () => {
      const { writer, reconciliation, findTransactions, lockTransferRead, order, committed } = fakeDatabase();
      findTransactions.mockResolvedValue([{ id: 10, transferId: 77 }, { id: 11, transferId: 77 }]);
      reconciliation.openStatement.mockImplementation(async () => ({ id: 20 }));
      reconciliation.lockTransactions.mockImplementation(async () => {
        order.push('rows');
        return [];
      });

      await writer.remove(paid());

      expect(lockTransferRead).toHaveBeenCalledWith({ where: { id: 77 }, lock: { mode: 'pessimistic_write' } });
      expect(order).toEqual(['provider', 'provider', 'statement', 'statement', 'transfer', 'rows', 'rows']);
      expect(committed.map(({ entity, row }) => [entity, row])).toEqual([
        ['delete-transactions', expect.anything()],
        ['delete-transfer', { id: 77 }],
        ['delete-payment', { id: 5 }],
      ]);
    });

    it('reads the transfer id from the withdrawal when the payment row is gone', async () => {
      const { writer, findTransactions, lockTransferRead } = fakeDatabase();
      findTransactions.mockResolvedValue([{ id: 10, transferId: 77 }]);

      await writer.remove(Object.assign(paid(), { paymentTransactionId: null }));

      expect(lockTransferRead).toHaveBeenCalledTimes(1);
    });

    it('skips the transfer lock and delete for an unlinked payment and for a skip', async () => {
      const { writer, lockTransferRead, committed } = fakeDatabase();

      await writer.remove(paid());

      expect(lockTransferRead).not.toHaveBeenCalled();
      expect(committed.map(({ entity }) => entity)).toEqual(['delete-transactions', 'delete-payment']);
    });

    it('deletes nothing, transfer included, when a linked row is cleared', async () => {
      const { writer, reconciliation, findTransactions, committed } = fakeDatabase();
      findTransactions.mockResolvedValue([{ id: 10, transferId: 77 }]);
      reconciliation.lockTransactions.mockResolvedValue([{ id: 10, reconciliationId: 7 }]);

      expect(await codeOf(writer.remove(paid()))).toMatchObject({ code: ErrorCodes.TRANSACTION_CLEARED });
      expect(committed).toEqual([]);
    });

    it('locks a single account once when the paying account is the source', async () => {
      const { writer, findProvider } = fakeDatabase();

      await writer.remove(Object.assign(paid(), { payingAccountId: 9 }));

      expect(findProvider).toHaveBeenCalledTimes(1);
    });

    it('answers TRANSACTION_CLEARED and deletes nothing when any linked row is cleared', async () => {
      const { writer, reconciliation, committed } = fakeDatabase();
      reconciliation.openStatement.mockResolvedValue({ id: 20 });
      reconciliation.lockTransactions.mockImplementation(async (_manager, accountId) =>
        accountId === 9 ? [{ id: 11, reconciliationId: 20 }, { id: 12, reconciliationId: 7 }] : []);

      expect(await codeOf(writer.remove(paid()))).toMatchObject({ code: ErrorCodes.TRANSACTION_CLEARED });
      expect(committed).toEqual([]);
    });

    it('treats a link to a statement when the account has no open one as cleared', async () => {
      const { writer, reconciliation } = fakeDatabase();
      reconciliation.lockTransactions.mockResolvedValue([{ id: 10, reconciliationId: 7 }]);

      expect(await codeOf(writer.remove(paid()))).toMatchObject({ code: ErrorCodes.TRANSACTION_CLEARED });
    });

    it('deletes ticked rows, uncleared rows and rows that no longer exist', async () => {
      const { writer, reconciliation, committed } = fakeDatabase();
      reconciliation.openStatement.mockResolvedValue({ id: 20 });
      reconciliation.lockTransactions.mockResolvedValue([{ id: 10, reconciliationId: 20 }, { id: 11, reconciliationId: null }]);

      await writer.remove(paid());

      expect(committed.map(({ entity }) => entity)).toEqual(['delete-transactions', 'delete-payment']);
    });

    it('re-checks the archived rule on the locked accounts, deleting nothing', async () => {
      const { writer, findProvider, committed } = fakeDatabase();
      findProvider.mockImplementation(async (options?: unknown) =>
        Object.assign(new Account(), { id: (options as { where: { id: number } }).where.id, archivedAt: (options as { where: { id: number } }).where.id === 3 ? new Date() : null }));

      expect(await codeOf(writer.remove(paid()))).toMatchObject({ code: ErrorCodes.ACCOUNT_ARCHIVED });
      expect(committed).toEqual([]);
    });

    it('answers 404 when the source account is gone', async () => {
      const { writer, findProvider } = fakeDatabase();
      findProvider.mockResolvedValue(null);

      await expect(writer.remove(paid())).rejects.toThrow(NotFoundException);
    });

    it.each(['ER_LOCK_DEADLOCK', 'ER_LOCK_WAIT_TIMEOUT'])('maps %s to CONCURRENT_UPDATE', async (code) => {
      const { writer } = fakeDatabase(1, mysqlError(code));

      expect(await codeOf(writer.remove(paid()))).toMatchObject({ code: ErrorCodes.CONCURRENT_UPDATE });
    });
  });
});
