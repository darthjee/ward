import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import type { Account } from '../../../../src/bank/entities/account.entity.js';
import { BillPayment } from '../../../../src/bank/entities/bill-payment.entity.js';
import type { Transaction } from '../../../../src/bank/entities/transaction.entity.js';
import { ErrorCodes } from '../../../../src/core/http/error-codes.js';
import type { OwnerContext } from '../../../../src/core/owner/owner-context.js';
import { buildAccount, ORGANIZATION, PERSONAL } from '../../../support/bank/account.js';
import { buildTransaction, conflictCode, setupTransactionService } from '../../../support/bank/transactions/transaction-service-setup.js';

// `update`: the edited fields, the accountant mark and the payment-generated rule. The
// reconciliation locks live in `transaction.service.update-locks.spec.ts`.

describe('TransactionService', () => {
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

    it('edits the counterparty', async () => {
      const { service, transactionRepository } = setupTransactionService();

      const result = await service.update(PERSONAL, 1, 5, { counterparty: 'Jane Doe' });

      expect(transactionRepository.save).toHaveBeenCalledWith(expect.objectContaining({ counterparty: 'Jane Doe' }));
      expect(result).toMatchObject({ counterparty: 'Jane Doe' });
    });

    it('clears the counterparty', async () => {
      const { service, transactionRepository } = setupTransactionService({ stored: buildTransaction({ counterparty: 'Jane Doe' }) });

      await service.update(PERSONAL, 1, 5, { counterparty: null });

      expect(transactionRepository.save).toHaveBeenCalledWith(expect.objectContaining({ counterparty: null }));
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
});
