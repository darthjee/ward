import { ForbiddenException, UnprocessableEntityException } from '@nestjs/common';
import { BillPayment } from '../../../../src/bank/entities/bill-payment.entity.js';
import type { Category } from '../../../../src/bank/entities/category.entity.js';
import type { Transaction } from '../../../../src/bank/entities/transaction.entity.js';
import type { CreateTransactionDto } from '../../../../src/bank/transactions/dto/create-transaction.dto.js';
import { ErrorCodes } from '../../../../src/core/http/error-codes.js';
import { buildAccount, ORGANIZATION, PERSONAL } from '../../../support/bank/account.js';
import { mysqlError } from '../../../support/bank/in-memory/in-memory-where.js';
import {
  buildCategory,
  buildStatement,
  buildTransaction,
  conflictCode,
  setupTransactionService,
  type TransactionServiceSetupOptions,
} from '../../../support/bank/transactions/transaction-service-setup.js';

// The `category_id` of `create` and `update`, and the accountant mark a category change clears.

const createDto = (fields: Partial<CreateTransactionDto> = {}): CreateTransactionDto =>
  ({ date: '2026-01-10', amount: '-12.50', description: 'Coffee', ...fields }) as CreateTransactionDto;

const ARCHIVED = new Date('2026-01-01T00:00:00Z');

const categories = (): Category[] => [
  buildCategory({ id: 20 }),
  buildCategory({ id: 21, kind: 'income' }),
  buildCategory({ id: 22, archivedAt: ARCHIVED }),
  buildCategory({ id: 23, userId: 8 }),
  buildCategory({ id: 24, userId: null, organizationId: 3 }),
];

const setup = (options: TransactionServiceSetupOptions = {}) =>
  setupTransactionService({ categories: categories(), ...options });

describe('TransactionService category', () => {
  describe('create', () => {
    it('stores and returns the category', async () => {
      const { service, transactionRepository } = setup();

      await expect(service.create(PERSONAL, 1, createDto({ category_id: 20 }))).resolves.toMatchObject({ category_id: 20 });
      expect(transactionRepository.save).toHaveBeenCalledWith(expect.objectContaining({ categoryId: 20 }));
    });

    it.each([
      ['an unknown', 999],
      ['another owner\'s', 23],
      ['the other context\'s', 24],
      ['an archived', 22],
    ])('answers 422 for %s category, writing nothing', async (_label, id) => {
      const { service, transactionRepository } = setup();

      expect(await conflictCode(service.create(PERSONAL, 1, createDto({ category_id: id })))).toBe(ErrorCodes.CATEGORY_NOT_FOUND);
      expect(transactionRepository.save).not.toHaveBeenCalled();
    });

    it('answers 422 before the archived-account 409', async () => {
      const { service } = setup({ account: buildAccount({ archivedAt: ARCHIVED }) });

      expect(await conflictCode(service.create(PERSONAL, 1, createDto({ category_id: 999 })))).toBe(ErrorCodes.CATEGORY_NOT_FOUND);
      expect(await conflictCode(service.create(PERSONAL, 1, createDto({ category_id: 20 })))).toBe(ErrorCodes.ACCOUNT_ARCHIVED);
    });

    it('answers 422 when the category is deleted before the write', async () => {
      const { service, transactionRepository } = setup();
      transactionRepository.save.mockRejectedValueOnce(mysqlError('ER_NO_REFERENCED_ROW_2'));

      expect(await conflictCode(service.create(PERSONAL, 1, createDto({ category_id: 20 })))).toBe(ErrorCodes.CATEGORY_NOT_FOUND);
    });

    it('rethrows a missing referenced row when no category was sent', async () => {
      const { service, transactionRepository } = setup();
      const error = mysqlError('ER_NO_REFERENCED_ROW_2');
      transactionRepository.save.mockRejectedValueOnce(error);

      await expect(service.create(PERSONAL, 1, createDto())).rejects.toBe(error);
    });
  });

  describe('update', () => {
    const tagged = (categoryId: number): Transaction => buildTransaction({ categoryId });

    it.each([
      ['sets', { category_id: 21 }, 21],
      ['clears', { category_id: null }, null],
      ['keeps an omitted', { description: 'Tea' }, 20],
    ])('%s the category', async (_label, dto, expected) => {
      const { service } = setup({ stored: tagged(20) });

      await expect(service.update(PERSONAL, 1, 5, dto)).resolves.toMatchObject({ category_id: expected });
    });

    it('accepts a resend of the current archived category, not of another one', async () => {
      const { service } = setup({ stored: tagged(22) });

      await expect(service.update(PERSONAL, 1, 5, { category_id: 22 })).resolves.toMatchObject({ category_id: 22 });
      expect(await conflictCode(service.update(PERSONAL, 1, 5, { category_id: 23 }))).toBe(ErrorCodes.CATEGORY_NOT_FOUND);
    });

    it('answers 422 for an unknown category, before the archived-account 409', async () => {
      const { service } = setup({ account: buildAccount({ archivedAt: ARCHIVED }) });

      await expect(service.update(PERSONAL, 1, 5, { category_id: 999 })).rejects.toThrow(UnprocessableEntityException);
    });

    it('answers 422 when the category is deleted before the write', async () => {
      const { service, transactionRepository } = setup();
      transactionRepository.save.mockRejectedValueOnce(mysqlError('ER_NO_REFERENCED_ROW_2'));

      expect(await conflictCode(service.update(PERSONAL, 1, 5, { category_id: 20 }))).toBe(ErrorCodes.CATEGORY_NOT_FOUND);
    });

    it('categorises a cleared row', async () => {
      const { service } = setup({
        stored: buildTransaction({ reconciliationId: 9 }),
        statements: [buildStatement({ reconciledAt: new Date() })],
      });

      await expect(service.update(PERSONAL, 1, 5, { category_id: 20 })).resolves.toMatchObject({ category_id: 20 });
    });

    it('needs admin on a payment-generated row, checked before the category', async () => {
      const { service, billPaymentRepository } = setup();
      billPaymentRepository.rows.push(Object.assign(new BillPayment(), { id: 1, sourceAccountId: 1, paymentTransactionId: 5 }));

      await expect(service.update({ ...ORGANIZATION, role: 'user' }, 1, 5, { category_id: 999 })).rejects.toThrow(ForbiddenException);
      await expect(service.update({ ...ORGANIZATION, role: 'admin' }, 1, 5, { category_id: 24 }))
        .resolves.toMatchObject({ category_id: 24 });
    });
  });

  describe('accountant mark', () => {
    const SENT_AT = new Date('2026-11-01T10:00:00Z');
    const provider = () => buildAccount({ type: 'provider_expense' });
    const sent = (fields: Partial<Transaction>) => buildTransaction({ sentToAccountantAt: SENT_AT, ...fields });
    const update = async (stored: Transaction, dto: object) =>
      setup({ account: provider(), stored }).service.update(PERSONAL, 1, 5, dto);

    it.each([
      ['a charge turns into a refund', { amount: -1250n, categoryId: 20 }, { amount: '12.50' }],
      ['a refund turns into a charge', { amount: 1250n, categoryId: 20 }, { amount: '-12.50' }],
    ])('is cleared when %s', async (_label, stored, dto) => {
      await expect(update(sent(stored), dto)).resolves.toMatchObject({ sent_to_accountant_at: null });
    });

    it.each([
      ['loses its category', { category_id: null }],
      ['takes an income category', { category_id: 21 }],
    ])('is cleared (and hidden) when a refund %s', async (_label, dto) => {
      const stored = sent({ amount: 1250n, categoryId: 20 });

      await expect(update(stored, dto)).resolves.not.toHaveProperty('sent_to_accountant_at');
    });

    it('is kept when a charge changes its category', async () => {
      await expect(update(sent({ categoryId: 20 }), { category_id: null })).resolves.toMatchObject({ sent_to_accountant_at: SENT_AT });
    });

    it('is kept when a refund changes its amount', async () => {
      await expect(update(sent({ amount: 1250n, categoryId: 20 }), { amount: '3' }))
        .resolves.toMatchObject({ sent_to_accountant_at: SENT_AT });
    });

    it('is kept by an unchanged resend, even after the category kind changed', async () => {
      const stored = sent({ amount: 1250n, categoryId: 21 });

      await expect(update(stored, { amount: '12.50', category_id: 21, description: 'Tea' }))
        .resolves.toMatchObject({ sent_to_accountant_at: SENT_AT });
    });
  });
});
