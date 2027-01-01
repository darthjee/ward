import { BadRequestException, NotFoundException } from '@nestjs/common';
import { AccountTypeRegistry } from '../../../../src/bank/account-types/account-type.registry.js';
import { RegularAccountHandler } from '../../../../src/bank/account-types/regular-account.handler.js';
import type { CreateTransactionDto } from '../../../../src/bank/transactions/dto/create-transaction.dto.js';
import { ErrorCodes } from '../../../../src/core/http/error-codes.js';
import { buildAccount, ORGANIZATION, PERSONAL } from '../../../support/bank/account.js';
import { mysqlError } from '../../../support/bank/in-memory/in-memory-where.js';
import { buildStatement, buildTransaction, conflictCode, setupTransactionService } from '../../../support/bank/transactions/transaction-service-setup.js';

// `create` and `delete`. `update` lives in `transaction.service.update.spec.ts`, its reconciliation
// locks in `transaction.service.update-locks.spec.ts`.

const createDto = (fields: Partial<CreateTransactionDto> = {}): CreateTransactionDto =>
  ({ date: '2026-01-10', amount: '-12.50', description: 'Coffee', ...fields }) as CreateTransactionDto;

describe('TransactionService', () => {
  describe('create', () => {
    it('stores the amount in minor units of the account currency, through the owned account', async () => {
      const { service, transactionRepository, accounts } = setupTransactionService();

      const result = await service.create(ORGANIZATION, 1, createDto());

      expect(accounts.findOwned).toHaveBeenCalledWith(ORGANIZATION, 1);
      expect(transactionRepository.create).toHaveBeenCalledWith({
        accountId: 1,
        date: '2026-01-10',
        amount: -1250n,
        description: 'Coffee',
        notes: null,
        counterparty: null,
        categoryId: null,
        classification: null,
        sentToAccountantAt: null,
      });
      expect(result).toEqual({
        id: 42,
        date: '2026-01-10',
        amount: '-12.50',
        description: 'Coffee',
        notes: null,
        counterparty: null,
        category_id: null,
        payment_generated: false,
        reconciliation: null,
        transfer: null,
        bill: null,
        created_at: expect.any(Date),
        updated_at: expect.any(Date),
      });
    });

    it('stores and returns a sent counterparty, defaulting to null when omitted', async () => {
      const { service, transactionRepository } = setupTransactionService();

      const result = await service.create(PERSONAL, 1, createDto({ counterparty: 'Jane Doe' }));

      expect(transactionRepository.create).toHaveBeenCalledWith(expect.objectContaining({ counterparty: 'Jane Doe' }));
      expect(result).toMatchObject({ counterparty: 'Jane Doe' });
    });

    it('answers transfer: null without the counterpart lookup', async () => {
      const { service, counterpartQuery } = setupTransactionService();

      await expect(service.create(PERSONAL, 1, createDto())).resolves.toMatchObject({ transfer: null });
      expect(counterpartQuery.counterparts).not.toHaveBeenCalled();
    });

    it('answers payment_generated: false without the payment-generated lookup', async () => {
      const { service, paymentGenerated } = setupTransactionService();

      await expect(service.create({ ...ORGANIZATION, role: 'user' }, 1, createDto())).resolves.toMatchObject({
        payment_generated: false,
      });
      expect(paymentGenerated.isPaymentGenerated).not.toHaveBeenCalled();
    });

    it.each([
      ['zero', '0.00', 'BRL'],
      ['three decimals in BRL', '10.555', 'BRL'],
      ['decimals in JPY', '1.5', 'JPY'],
      ['four decimals in BHD', '1.2345', 'BHD'],
      ['over 10^13 minor units', '100000000000.01', 'BRL'],
    ])('rejects %s with a 400', async (_label, amount, currency) => {
      const { service } = setupTransactionService({ account: buildAccount({ currency }) });

      await expect(service.create(PERSONAL, 1, createDto({ amount }))).rejects.toThrow(BadRequestException);
    });

    it.each([
      ['500', 'JPY', '500'],
      ['-1.234', 'BHD', '-1.234'],
      ['100000000000.00', 'BRL', '100000000000.00'],
    ])('accepts %s in %s', async (amount, currency, expected) => {
      const { service } = setupTransactionService({ account: buildAccount({ currency }) });

      await expect(service.create(PERSONAL, 1, createDto({ amount }))).resolves.toMatchObject({ amount: expected });
    });

    it('answers 409 on an archived account', async () => {
      const { service } = setupTransactionService({ account: buildAccount({ archivedAt: new Date() }) });

      expect(await conflictCode(service.create(PERSONAL, 1, createDto()))).toBe(ErrorCodes.ACCOUNT_ARCHIVED);
    });

    it('answers 404 for an account that is not owned', async () => {
      const { service } = setupTransactionService({ account: null });

      await expect(service.create(PERSONAL, 1, createDto())).rejects.toThrow(NotFoundException);
    });

    it('returns an unsent mark on a new provider-expense charge', async () => {
      const { service } = setupTransactionService({ account: buildAccount({ type: 'provider_expense' }) });

      await expect(service.create(PERSONAL, 1, createDto())).resolves.toMatchObject({ sent_to_accountant_at: null });
    });

    it('omits the mark on a new provider-expense payment', async () => {
      const { service } = setupTransactionService({ account: buildAccount({ type: 'provider_expense' }) });

      const result = await service.create(PERSONAL, 1, createDto({ amount: '12.50' }));

      expect(result).not.toHaveProperty('sent_to_accountant_at');
    });

    it('answers 404 for an account type without a ledger', async () => {
      const { service } = setupTransactionService();
      const handler = Object.assign(new RegularAccountHandler(), { carriesLedger: false });
      Object.assign(service, { registry: new AccountTypeRegistry([handler]) });

      await expect(service.create(PERSONAL, 1, createDto())).rejects.toThrow(NotFoundException);
    });
  });

  describe('delete', () => {
    it('hard-deletes the transaction of the account', async () => {
      const { service, transactionRepository } = setupTransactionService();

      await service.delete(PERSONAL, 1, 5);

      expect(transactionRepository.delete).toHaveBeenCalledWith({ id: 5, accountId: 1 });
    });

    it('answers 404 for a transaction of another account', async () => {
      const { service, transactionRepository } = setupTransactionService({ account: buildAccount(), stored: null });

      await expect(service.delete(PERSONAL, 1, 5)).rejects.toThrow(NotFoundException);
      expect(transactionRepository.delete).not.toHaveBeenCalled();
    });

    it('answers 409 on an archived account', async () => {
      const { service } = setupTransactionService({ account: buildAccount({ archivedAt: new Date() }) });

      expect(await conflictCode(service.delete(PERSONAL, 1, 5))).toBe(ErrorCodes.ACCOUNT_ARCHIVED);
    });
    it('answers TRANSACTION_CLEARED for a cleared row, as any role, deleting nothing', async () => {
      const finished = buildStatement({ id: 8, reconciledAt: new Date() });
      const { service, transactionRepository } = setupTransactionService({ account: buildAccount(), stored: buildTransaction({ reconciliationId: 8 }), statements: [finished] });

      expect(await conflictCode(service.delete({ ...ORGANIZATION, role: 'admin' }, 1, 5))).toBe(ErrorCodes.TRANSACTION_CLEARED);
      expect(await conflictCode(service.delete({ ...ORGANIZATION, role: 'owner' }, 1, 5))).toBe(ErrorCodes.TRANSACTION_CLEARED);
      expect(transactionRepository.delete).not.toHaveBeenCalled();
    });

    it('deletes a ticked row', async () => {
      const { service, transactionRepository } = setupTransactionService({ account: buildAccount(), stored: buildTransaction({ reconciliationId: 9 }), statements: [buildStatement()] });

      await service.delete(PERSONAL, 1, 5);

      expect(transactionRepository.delete).toHaveBeenCalledWith({ id: 5, accountId: 1 });
    });

    it('locks the account and the row inside one DB transaction', async () => {
      const { service, manager, accountLocks, reconciliationQuery } = setupTransactionService();

      await service.delete(PERSONAL, 1, 5);

      expect(manager.transaction).toHaveBeenCalledTimes(1);
      expect(accountLocks).toEqual(['pessimistic_write']);
      expect(reconciliationQuery.lockTransactions).toHaveBeenCalledWith(manager, 1, [5]);
    });

    it('answers CONCURRENT_UPDATE on a lock wait timeout', async () => {
      const { service, manager } = setupTransactionService();
      manager.transaction.mockRejectedValue(mysqlError('ER_LOCK_WAIT_TIMEOUT'));

      expect(await conflictCode(service.delete(PERSONAL, 1, 5))).toBe(ErrorCodes.CONCURRENT_UPDATE);
    });
  });
});
