import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { buildAccount, ORGANIZATION, PERSONAL } from './account.test-support.js';
import { ErrorCodes } from '../../core/http/error-codes.js';
import type { OwnerContext } from '../../core/owner/owner-context.js';
import { AccountTypeRegistry } from '../account-types/account-type.registry.js';
import { RegularAccountHandler } from '../account-types/regular-account.handler.js';
import type { CreateTransactionDto } from '../dto/create-transaction.dto.js';
import { Account } from '../entities/account.entity.js';
import { BillPayment } from '../entities/bill-payment.entity.js';
import { Transaction } from '../entities/transaction.entity.js';
import { mysqlError } from './support/in-memory-where.js';
import { buildStatement, buildTransaction, conflictCode, setupTransactionService } from './support/transaction-service-setup.js';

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
        sentToAccountantAt: null,
      });
      expect(result).toEqual({
        id: 42,
        date: '2026-01-10',
        amount: '-12.50',
        description: 'Coffee',
        notes: null,
        payment_generated: false,
        reconciliation: null,
        transfer: null,
        created_at: expect.any(Date),
        updated_at: expect.any(Date),
      });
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

  describe('update', () => {
    it('looks the transaction up within the account and edits the sent fields', async () => {
      const { service, transactionRepository } = setupTransactionService();

      const result = await service.update(PERSONAL, 1, 5, { amount: '3', notes: null, description: undefined });

      expect(transactionRepository.findOneBy).toHaveBeenCalledWith({ id: 5, accountId: 1 });
      expect(transactionRepository.save).toHaveBeenCalledWith(
        expect.objectContaining({ amount: 300n, notes: null, description: 'Coffee', date: '2026-01-10' }),
      );
      expect(result.amount).toBe('3.00');
    });

    it('edits the date and description', async () => {
      const { service, transactionRepository } = setupTransactionService();

      await service.update(PERSONAL, 1, 5, { date: '2026-01-01', description: 'Tea' });

      expect(transactionRepository.save).toHaveBeenCalledWith(
        expect.objectContaining({ date: '2026-01-01', description: 'Tea', amount: -1250n }),
      );
    });

    it('answers 404 for a transaction of another account', async () => {
      const { service } = setupTransactionService({ account: buildAccount(), stored: null });

      await expect(service.update(PERSONAL, 1, 5, {})).rejects.toThrow(NotFoundException);
    });

    it('rejects a zero amount', async () => {
      const { service } = setupTransactionService();

      await expect(service.update(PERSONAL, 1, 5, { amount: '0' })).rejects.toThrow(BadRequestException);
    });

    it('answers 409 on an archived account', async () => {
      const { service } = setupTransactionService({ account: buildAccount({ archivedAt: new Date() }) });

      expect(await conflictCode(service.update(PERSONAL, 1, 5, {}))).toBe(ErrorCodes.ACCOUNT_ARCHIVED);
    });

    describe('on a sent provider-expense charge', () => {
      const SENT_AT = new Date('2026-11-01T10:00:00Z');
      const provider = (): Account => buildAccount({ type: 'provider_expense' });
      const sent = (): Transaction => buildTransaction({ sentToAccountantAt: SENT_AT });

      it('clears the mark when the amount turns positive (a payment)', async () => {
        const { service, transactionRepository } = setupTransactionService({ account: provider(), stored: sent() });

        const result = await service.update(PERSONAL, 1, 5, { amount: '12.50' });

        expect(transactionRepository.save).toHaveBeenCalledWith(expect.objectContaining({ sentToAccountantAt: null }));
        expect(result).not.toHaveProperty('sent_to_accountant_at');
      });

      it('yields an unsent charge when flipped back', async () => {
        const { service } = setupTransactionService({ account: provider(), stored: buildTransaction({ amount: 1250n, sentToAccountantAt: null }) });

        await expect(service.update(PERSONAL, 1, 5, { amount: '-12.50' })).resolves.toMatchObject({
          sent_to_accountant_at: null,
        });
      });

      it('keeps the mark on a new negative amount', async () => {
        const { service } = setupTransactionService({ account: provider(), stored: sent() });

        await expect(service.update(PERSONAL, 1, 5, { amount: '-99.00' })).resolves.toMatchObject({
          sent_to_accountant_at: SENT_AT,
        });
      });

      it('keeps the mark on any other edit', async () => {
        const { service } = setupTransactionService({ account: provider(), stored: sent() });

        await expect(service.update(PERSONAL, 1, 5, { description: 'Tea', notes: 'n', date: '2026-01-01' })).resolves.toMatchObject({
          sent_to_accountant_at: SENT_AT,
        });
      });
    });

    describe('on a payment-generated transaction', () => {
      const asRole = (role: 'owner' | 'admin' | 'user') => ({ ...ORGANIZATION, role });
      const COLUMNS = ['paymentTransactionId', 'withdrawalTransactionId', 'chargeTransactionId'] as const;
      const generatedBy = (column: (typeof COLUMNS)[number], sourceAccountId = 1) => {
        const context = setupTransactionService();
        context.billPaymentRepository.rows.push(Object.assign(new BillPayment(), { id: 1, sourceAccountId, [column]: 5 }));

        return context;
      };

      it.each(COLUMNS)('forbids an organization user when referenced by %s', async (column) => {
        const { service, transactionRepository } = generatedBy(column);
        const error = await service.update(asRole('user'), 1, 5, { description: 'Tea' }).catch((caught: unknown) => caught);

        expect(error).toBeInstanceOf(ForbiddenException);
        expect((error as ForbiddenException).getResponse()).toEqual({ statusCode: 403, message: 'Forbidden' });
        expect(transactionRepository.save).not.toHaveBeenCalled();
      });

      it('runs one owner-scoped lookup for a user', async () => {
        const { service, paymentGenerated } = generatedBy('chargeTransactionId');

        await service.update(asRole('user'), 1, 5, {}).catch(() => undefined);

        expect(paymentGenerated.isPaymentGenerated).toHaveBeenCalledTimes(1);
        expect(paymentGenerated.isPaymentGenerated).toHaveBeenCalledWith(asRole('user'), 5);
      });

      it.each(COLUMNS)('ignores a bill payment of another owner context referencing the id by %s', async (column) => {
        const { service, transactionRepository, paymentGenerated } = generatedBy(column, 2);

        await service.update(asRole('user'), 1, 5, { description: 'Tea' });

        // The service's pre-check and the writer's own check under the locks.
        expect(paymentGenerated.isPaymentGenerated).toHaveBeenCalledTimes(2);
        expect(transactionRepository.save).toHaveBeenCalled();
      });

      it('fails closed: an unknown role is checked like a user', async () => {
        const { service, transactionRepository, paymentGenerated } = generatedBy('paymentTransactionId');
        const unknown = { ...ORGANIZATION, role: 'guest' } as unknown as OwnerContext;

        await expect(service.update(unknown, 1, 5, { description: 'Tea' })).rejects.toThrow(ForbiddenException);
        expect(paymentGenerated.isPaymentGenerated).toHaveBeenCalledTimes(1);
        expect(transactionRepository.save).not.toHaveBeenCalled();
      });

      it.each([
        ['an organization admin', asRole('admin')],
        ['an organization owner', asRole('owner')],
        ['the personal context', PERSONAL],
      ])('allows %s, running the pre-check and the writer\'s lookup', async (_label, owner) => {
        const { service, transactionRepository, paymentGenerated } = generatedBy('paymentTransactionId');

        await service.update(owner, 1, 5, { description: 'Tea' });

        expect(transactionRepository.save).toHaveBeenCalled();
        expect(paymentGenerated.isPaymentGenerated).toHaveBeenCalledTimes(2);
        expect(paymentGenerated.isPaymentGenerated).toHaveBeenCalledWith(owner, 5);
      });

      it.each([
        ['an organization admin', asRole('admin')],
        ['an organization owner', asRole('owner')],
      ])('answers payment_generated: true to %s', async (_label, owner) => {
        const { service } = generatedBy('withdrawalTransactionId');

        await expect(service.update(owner, 1, 5, { description: 'Tea' })).resolves.toMatchObject({
          description: 'Tea',
          payment_generated: true,
        });
      });

      it('answers payment_generated: false when the payment belongs to another owner', async () => {
        const { service } = generatedBy('paymentTransactionId', 2);

        await expect(service.update(asRole('user'), 1, 5, { description: 'Tea' })).resolves.toMatchObject({
          payment_generated: false,
        });
      });
    });

    it('allows an organization user to edit a plain transaction', async () => {
      const { service, transactionRepository, paymentGenerated } = setupTransactionService();

      await expect(service.update({ ...ORGANIZATION, role: 'user' }, 1, 5, { description: 'Tea' })).resolves.toMatchObject({
        payment_generated: false,
      });

      expect(paymentGenerated.isPaymentGenerated).toHaveBeenCalledTimes(2);
      expect(transactionRepository.save).toHaveBeenCalled();
    });

    it('answers 404 for an unknown transaction as a user, without the payment-generated lookup', async () => {
      const { service, paymentGenerated } = setupTransactionService({ account: buildAccount(), stored: null });

      await expect(service.update({ ...ORGANIZATION, role: 'user' }, 1, 5, {})).rejects.toThrow(NotFoundException);
      expect(paymentGenerated.isPaymentGenerated).not.toHaveBeenCalled();
    });

    it('never touches the mark of a positive amount on another account type', async () => {
      const { service, transactionRepository } = setupTransactionService({ account: buildAccount(), stored: buildTransaction({ sentToAccountantAt: null }) });

      const result = await service.update(PERSONAL, 1, 5, { amount: '3' });

      expect(transactionRepository.save).toHaveBeenCalledWith(expect.objectContaining({ sentToAccountantAt: null }));
      expect(result).not.toHaveProperty('sent_to_accountant_at');
    });
  });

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
      billPaymentRepository.rows.push(Object.assign(new BillPayment(), { id: 1, sourceAccountId: 1, chargeTransactionId: 5 }));

      await expect(service.update({ ...ORGANIZATION, role: 'user' }, 1, 5, {})).rejects.toThrow(ForbiddenException);
      expect(manager.transaction).not.toHaveBeenCalled();
    });

    it('still answers the archived 409 to an admin on a payment-generated row', async () => {
      const { service, billPaymentRepository } = setupTransactionService({ account: buildAccount({ archivedAt: new Date() }) });
      billPaymentRepository.rows.push(Object.assign(new BillPayment(), { id: 1, sourceAccountId: 1, chargeTransactionId: 5 }));

      expect(await conflictCode(service.update({ ...ORGANIZATION, role: 'admin' }, 1, 5, {}))).toBe(ErrorCodes.ACCOUNT_ARCHIVED);
    });

    it('answers the 400 of a bad amount before the payment-generated 403', async () => {
      const { service, billPaymentRepository } = setupTransactionService({ account: buildAccount() });
      billPaymentRepository.rows.push(Object.assign(new BillPayment(), { id: 1, sourceAccountId: 1, chargeTransactionId: 5 }));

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

      await expect(service.update(PERSONAL, 1, 5, { amount: '-12.5', date: '2026-01-10', description: 'Tea', notes: 'n' })).resolves.toMatchObject({
        description: 'Tea',
        reconciliation: { id: 8, status: 'finished', statement_date: '2025-12-31' },
      });
    });

    it('checks the payment-generated 403 before TRANSACTION_CLEARED', async () => {
      const { service, billPaymentRepository } = setupTransactionService({ account: buildAccount(), stored: clearedRow(), statements: [FINISHED] });
      billPaymentRepository.rows.push(Object.assign(new BillPayment(), { id: 1, sourceAccountId: 1, chargeTransactionId: 5 }));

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
