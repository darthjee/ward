import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { BillPayment } from '../../../../src/bank/entities/bill-payment.entity.js';
import { ErrorCodes } from '../../../../src/core/http/error-codes.js';
import { buildAccount, ORGANIZATION, PERSONAL } from '../../../support/bank/account.js';
import { mysqlError } from '../../../support/bank/in-memory/in-memory-where.js';
import { buildStatement, buildTransaction, conflictCode, setupTransactionService } from '../../../support/bank/transactions/transaction-service-setup.js';

// `update` under the reconciliation locks: lock order, error precedence and the cleared / ticked
// rows. The rest of `update` lives in `transaction.service.update.spec.ts`.

/** A fresh bill payment of account 1 charged by transaction 5, making it payment-generated. */
const chargeOf5 = (): BillPayment => Object.assign(new BillPayment(), { id: 1, sourceAccountId: 1, chargeTransactionId: 5 });

describe('TransactionService', () => {
  describe('update under the reconciliation locks', () => {
    const FINISHED = buildStatement({ id: 8, statementDate: '2025-12-31', reconciledAt: new Date('2026-01-01T00:00:00Z') });
    const OPEN = buildStatement({ id: 9, statementDate: '2026-01-31' });
    const clearedRow = () => buildTransaction({ reconciliationId: 8 });
    const tickedRow = () => buildTransaction({ reconciliationId: 9 });

    it('re-reads the account and the row under a pessimistic write lock, inside one DB transaction', async () => {
      const { service, manager, accountLocks, reconciliationQuery } = setupTransactionService();

      await service.update(PERSONAL, 1, 5, { description: 'Tea' });

      expect(manager.transaction).toHaveBeenCalledTimes(1);
      expect(accountLocks).toEqual(['pessimistic_write']);
      expect(reconciliationQuery.lockTransactions).toHaveBeenCalledWith(manager, 1, [5]);
    });

    it('answers CONCURRENT_UPDATE when the database picks the request as a deadlock victim', async () => {
      const { service, manager } = setupTransactionService();
      manager.transaction.mockRejectedValue(mysqlError('ER_LOCK_DEADLOCK'));

      expect(await conflictCode(service.update(PERSONAL, 1, 5, { description: 'Tea' }))).toBe(ErrorCodes.CONCURRENT_UPDATE);
    });

    it('checks the payment-generated 403 before the archived account 409', async () => {
      const { service, billPaymentRepository, manager } = setupTransactionService({ account: buildAccount({ archivedAt: new Date() }) });
      billPaymentRepository.rows.push(chargeOf5());

      await expect(service.update({ ...ORGANIZATION, role: 'user' }, 1, 5, {})).rejects.toThrow(ForbiddenException);
      expect(manager.transaction).not.toHaveBeenCalled();
    });

    it('still answers the archived 409 to an admin on a payment-generated row', async () => {
      const { service, billPaymentRepository } = setupTransactionService({ account: buildAccount({ archivedAt: new Date() }) });
      billPaymentRepository.rows.push(chargeOf5());

      expect(await conflictCode(service.update({ ...ORGANIZATION, role: 'admin' }, 1, 5, {}))).toBe(ErrorCodes.ACCOUNT_ARCHIVED);
    });

    it('answers the 400 of a bad amount before the payment-generated 403', async () => {
      const { service, billPaymentRepository } = setupTransactionService({ account: buildAccount() });
      billPaymentRepository.rows.push(chargeOf5());

      await expect(service.update({ ...ORGANIZATION, role: 'user' }, 1, 5, { amount: '0' })).rejects.toThrow(BadRequestException);
    });

    it('rejects an invalid amount before locking anything', async () => {
      const { service, manager } = setupTransactionService({ account: buildAccount(), stored: buildTransaction(), statements: [FINISHED] });

      await expect(service.update(PERSONAL, 1, 5, { amount: '0' })).rejects.toThrow(BadRequestException);
      expect(manager.transaction).not.toHaveBeenCalled();
    });

    it('answers 404 for an unknown transaction before the 400', async () => {
      const { service } = setupTransactionService({ account: buildAccount(), stored: null });

      await expect(service.update(PERSONAL, 1, 5, { amount: '0' })).rejects.toThrow(NotFoundException);
    });

    it.each([
      ['amount', { amount: '12' }],
      ['date', { date: '2026-01-11' }],
      ['amount with a description', { amount: '12', description: 'Tea' }],
    ])('answers TRANSACTION_CLEARED when a cleared row changes its %s, applying nothing', async (_label, dto) => {
      const { service, transactionRepository } = setupTransactionService({ account: buildAccount(), stored: clearedRow(), statements: [FINISHED] });

      expect(await conflictCode(service.update(PERSONAL, 1, 5, dto))).toBe(ErrorCodes.TRANSACTION_CLEARED);
      expect(transactionRepository.save).not.toHaveBeenCalled();
    });

    it('accepts a cleared row with the same value (12.5 vs 12.50) and a new description, with its statement', async () => {
      const { service } = setupTransactionService({ account: buildAccount(), stored: clearedRow(), statements: [FINISHED] });

      await expect(
        service.update(PERSONAL, 1, 5, { amount: '-12.5', date: '2026-01-10', description: 'Tea', notes: 'n', counterparty: 'Jane Doe' }),
      ).resolves.toMatchObject({
        description: 'Tea',
        counterparty: 'Jane Doe',
        reconciliation: { id: 8, status: 'finished', statement_date: '2025-12-31' },
      });
    });

    it('checks the payment-generated 403 before TRANSACTION_CLEARED', async () => {
      const { service, billPaymentRepository } = setupTransactionService({ account: buildAccount(), stored: clearedRow(), statements: [FINISHED] });
      billPaymentRepository.rows.push(chargeOf5());

      await expect(service.update({ ...ORGANIZATION, role: 'user' }, 1, 5, { amount: '12' })).rejects.toThrow(ForbiddenException);
    });

    it('treats a link to a statement other than the open one as cleared', async () => {
      const { service } = setupTransactionService({ account: buildAccount(), stored: clearedRow(), statements: [FINISHED, OPEN] });

      expect(await conflictCode(service.update(PERSONAL, 1, 5, { date: '2026-01-11' }))).toBe(ErrorCodes.TRANSACTION_CLEARED);
    });

    it('lets a ticked row change its amount and keeps it ticked', async () => {
      const { service, transactionRepository } = setupTransactionService({ account: buildAccount(), stored: tickedRow(), statements: [OPEN] });

      const result = await service.update(PERSONAL, 1, 5, { amount: '12' });

      expect(transactionRepository.save).toHaveBeenCalledWith(expect.objectContaining({ reconciliationId: 9 }));
      expect(result.reconciliation).toEqual({ id: 9, status: 'open', statement_date: '2026-01-31' });
    });

    it('locks the open statement row, after the account, when the date is edited', async () => {
      const { service, statementLocks } = setupTransactionService({ account: buildAccount(), stored: tickedRow(), statements: [OPEN] });

      await service.update(PERSONAL, 1, 5, { date: '2026-01-20' });
      await service.update(PERSONAL, 1, 5, { description: 'Tea' });

      expect(statementLocks).toEqual(['pessimistic_write']);
    });

    it.each([
      ['after the statement date', '2026-02-01', null],
      ['before the opening date', '2025-12-31', null],
      ['on the statement date', '2026-01-31', 9],
      ['on the opening date', '2026-01-01', 9],
    ])('moving a ticked row %s leaves reconciliationId = %s', async (_label, date, expected) => {
      const { service, transactionRepository } = setupTransactionService({ account: buildAccount(), stored: tickedRow(), statements: [OPEN] });

      await service.update(PERSONAL, 1, 5, { date });

      expect(transactionRepository.save).toHaveBeenCalledWith(expect.objectContaining({ reconciliationId: expected }));
    });
  });
});
