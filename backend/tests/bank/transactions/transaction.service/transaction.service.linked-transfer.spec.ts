import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { BillPayment } from '../../../../src/bank/entities/bill-payment.entity.js';
import { Transaction } from '../../../../src/bank/entities/transaction.entity.js';
import { ErrorCodes } from '../../../../src/core/http/error-codes.js';
import { buildAccount, ORGANIZATION, PERSONAL } from '../../../support/bank/account.js';
import { buildStatement, buildTransaction, conflictCode, setupTransactionService } from '../../../support/bank/transactions/transaction-service-setup.js';
import { buildTransferPair } from '../../../support/bank/transfers/build-transfer-pair.js';

describe('TransactionService', () => {
  describe('update of a linked transfer row: amount rules', () => {
    const linked = (fields: Partial<Transaction> = {}): Transaction => buildTransaction({ transferId: 4, ...fields });
    const SIDES = [
      ['the source side', -1250n, '12.50'],
      ['the destination side', 1250n, '-12.50'],
    ] as const;

    async function rejection(promise: Promise<unknown>): Promise<BadRequestException> {
      const error = await promise.catch((caught: unknown) => caught);

      expect(error).toBeInstanceOf(BadRequestException);
      return error as BadRequestException;
    }

    it.each(SIDES)('rejects a sign flip on %s with TRANSFER_DIRECTION_FIXED, writing nothing', async (_label, stored, amount) => {
      const { service, manager, transactionRepository, pairWriter } = setupTransactionService({ account: buildAccount(), stored: linked({ amount: stored }) });
      const delegate = jest.spyOn(pairWriter, 'update');

      const error = await rejection(service.update(PERSONAL, 1, 5, { amount }));

      expect(error.getResponse()).toMatchObject({ code: ErrorCodes.TRANSFER_DIRECTION_FIXED });
      expect(delegate).not.toHaveBeenCalled();
      expect(manager.transaction).not.toHaveBeenCalled();
      expect(transactionRepository.save).not.toHaveBeenCalled();
    });

    it.each(['0', '0.00', '-0'])('rejects the amount %s with the transfer zero message, writing nothing', async (amount) => {
      const { service, manager, pairWriter } = setupTransactionService({ account: buildAccount(), stored: linked() });
      const delegate = jest.spyOn(pairWriter, 'update');

      const error = await rejection(service.update(PERSONAL, 1, 5, { amount }));

      expect(error.getResponse()).toEqual({ code: ErrorCodes.VALIDATION_FAILED, message: 'amount of a transfer must not be zero' });
      expect(error.message).not.toMatch(/sign|direction/i);
      expect(delegate).not.toHaveBeenCalled();
      expect(manager.transaction).not.toHaveBeenCalled();
    });

    it('keeps the generic zero message on an unlinked row', async () => {
      const { service } = setupTransactionService({ account: buildAccount(), stored: buildTransaction({ transferId: null }) });

      const error = await rejection(service.update(PERSONAL, 1, 5, { amount: '0' }));

      expect(error.getResponse()).toMatchObject({ message: 'amount must not be zero' });
      expect(error.getResponse()).not.toHaveProperty('code');
    });

    it('keeps every other parse error', async () => {
      const { service } = setupTransactionService({ account: buildAccount(), stored: linked() });

      const error = await rejection(service.update(PERSONAL, 1, 5, { amount: '-10.555' }));

      expect(error.getResponse()).not.toHaveProperty('code');
    });

    it.each([
      ['a cleared row', buildAccount(), linked({ reconciliationId: 8 })],
      ['an archived account', buildAccount({ archivedAt: new Date() }), linked()],
    ])('answers the 400 before any 409 on %s', async (_label, account, stored) => {
      const finished = buildStatement({ id: 8, reconciledAt: new Date() });
      const { service } = setupTransactionService({ account, stored, statements: [finished] });

      const error = await rejection(service.update(PERSONAL, 1, 5, { amount: '12' }));

      expect(error.getResponse()).toMatchObject({ code: ErrorCodes.TRANSFER_DIRECTION_FIXED });
    });

    it.each([
      ['a new magnitude', { amount: '-20' }, -2000n],
      ['no amount', { description: 'Tea' }, undefined],
    ])('delegates %s to the pair writer with the pre-read row', async (_label, dto, amount) => {
      const stored = linked();
      const { service, writer, pairWriter } = setupTransactionService({ account: buildAccount(), stored });
      const delegate = jest.spyOn(pairWriter, 'update').mockResolvedValue({ id: 5 } as never);
      const single = jest.spyOn(writer, 'update');

      await expect(service.update(PERSONAL, 1, 5, dto)).resolves.toEqual({ id: 5 });

      expect(delegate).toHaveBeenCalledWith(PERSONAL, 1, stored, expect.objectContaining({ amount }));
      expect(single).not.toHaveBeenCalled();
    });

    it('leaves an unlinked row on the single-row path, with no extra read', async () => {
      const { service, writer, pairWriter, transactionRepository } = setupTransactionService({ account: buildAccount(), stored: buildTransaction({ transferId: null }) });
      const delegate = jest.spyOn(pairWriter, 'update');
      const single = jest.spyOn(writer, 'update');

      await service.update(PERSONAL, 1, 5, { amount: '12' });

      expect(single).toHaveBeenCalledWith(PERSONAL, 1, 5, {
        amount: 1200n,
        date: undefined,
        description: undefined,
        notes: undefined,
        counterparty: undefined,
      });
      expect(delegate).not.toHaveBeenCalled();
      expect(transactionRepository.findOneBy).toHaveBeenCalledTimes(2);
    });
  });

  describe('update of a linked transfer', () => {
    it('mirrors the amount and keeps date, description and notes per side', async () => {
      const { service, owner, source, destination, checking, stored } = await buildTransferPair();

      await service.update(owner, checking.id, source.id, { amount: '-7.50', date: '2026-01-12', description: 'Out' });

      expect(stored(source.id)).toMatchObject({ amount: -750n, date: '2026-01-12', description: 'Out' });
      expect(stored(destination.id)).toMatchObject({ amount: 750n, date: '2026-01-10', description: destination.description });
    });

    it('names the cleared counterpart', async () => {
      const pair = await buildTransferPair();
      const statement = await pair.seedStatement(pair.savings.id, '2026-01-31', 0n, true);
      Object.assign(pair.stored(pair.destination.id) as Transaction, { reconciliationId: statement.id });

      expect(await conflictCode(pair.service.update(pair.owner, pair.checking.id, pair.source.id, { amount: '-7' })))
        .toBe(ErrorCodes.TRANSFER_COUNTERPART_CLEARED);
    });
  });

  describe('delete of a linked transfer', () => {
    it.each(['source', 'destination'] as const)('removes both sides and the transfer row from the %s side', async (name) => {
      const pair = await buildTransferPair();

      await pair.service.delete(pair.owner, pair[name].accountId, pair[name].id);

      expect(pair.repos.transactions.rows).toEqual([]);
      expect(pair.repos.transfers.rows).toEqual([]);
    });

    it('lets an organization admin delete a linked row, which is not payment-generated', async () => {
      const pair = await buildTransferPair({ ...ORGANIZATION, role: 'admin' });

      await pair.service.delete(pair.owner, pair.checking.id, pair.source.id);

      expect(pair.repos.transactions.rows).toEqual([]);
    });

    it('names the cleared counterpart, deleting nothing', async () => {
      const pair = await buildTransferPair();
      const statement = await pair.seedStatement(pair.savings.id, '2026-01-31', 0n, true);
      Object.assign(pair.stored(pair.destination.id) as Transaction, { reconciliationId: statement.id });

      expect(await conflictCode(pair.service.delete(pair.owner, pair.checking.id, pair.source.id)))
        .toBe(ErrorCodes.TRANSFER_COUNTERPART_CLEARED);
      expect(pair.repos.transactions.rows).toHaveLength(2);
    });
  });

  describe('a bill pair', () => {
    // The pair seeded by `buildTransferPair` is a paid bill: the destination (savings, +5.00) is the payment on
    // the debt account, the source (checking, -5.00) the withdrawal, and a charge sits on savings outside the group.
    async function buildBillPair(owner?: Parameters<typeof buildTransferPair>[0]) {
      const pair = await buildTransferPair(owner);
      const charge = await pair.repos.transactions.save(pair.repos.transactions.create({
        accountId: pair.savings.id, date: '2026-01-10', amount: -500n, description: 'Charge', notes: null,
      }));
      const payment = pair.repos.billPayments.create({
        sourceAccountId: pair.savings.id,
        payingAccountId: pair.checking.id,
        status: 'paid',
        amount: 500n,
        paidOn: '2026-01-10',
        paymentTransactionId: pair.destination.id,
        withdrawalTransactionId: pair.source.id,
        chargeTransactionId: charge.id,
      } as Partial<BillPayment>);
      await pair.repos.billPayments.save(payment);

      return { ...pair, charge, payment };
    }

    describe('delete', () => {
      it.each(['source', 'destination'] as const)('answers BILL_PAYMENT_TRANSACTION from the %s side, deleting nothing', async (name) => {
        const pair = await buildBillPair();

        expect(await conflictCode(pair.service.delete(pair.owner, pair[name].accountId, pair[name].id)))
          .toBe(ErrorCodes.BILL_PAYMENT_TRANSACTION);
        expect(pair.repos.transactions.rows).toHaveLength(3);
        expect(pair.repos.transfers.rows).toHaveLength(1);
        expect(pair.manager.transaction).not.toHaveBeenCalled();
      });

      it('wins over an archived account (either side)', async () => {
        const pair = await buildBillPair();
        pair.account(pair.savings.id).archivedAt = new Date();

        expect(await conflictCode(pair.service.delete(pair.owner, pair.checking.id, pair.source.id)))
          .toBe(ErrorCodes.BILL_PAYMENT_TRANSACTION);
      });

      it.each(['source', 'destination'] as const)('wins over a cleared %s side', async (name) => {
        const pair = await buildBillPair();
        const statement = await pair.seedStatement(pair[name].accountId, '2026-01-31', 0n, true);
        Object.assign(pair.stored(pair[name].id) as Transaction, { reconciliationId: statement.id });

        expect(await conflictCode(pair.service.delete(pair.owner, pair.checking.id, pair.source.id)))
          .toBe(ErrorCodes.BILL_PAYMENT_TRANSACTION);
      });

      it('still deletes the charge, which is outside the group', async () => {
        const pair = await buildBillPair();

        await pair.service.delete(pair.owner, pair.savings.id, pair.charge.id);

        expect(pair.stored(pair.charge.id)).toBeUndefined();
        expect(pair.repos.transactions.rows).toHaveLength(2);
      });
    });

    describe('update', () => {
      const ADMIN = { ...ORGANIZATION, role: 'admin' } as const;
      const USER = { ...ORGANIZATION, role: 'user' } as const;

      it.each([
        ['source', '-7.50', -750n, 750n],
        ['destination', '7.50', 750n, -750n],
      ] as const)('mirrors an amount edit from the %s side onto the counterpart and the bill payment', async (name, amount, edited, mirrored) => {
        const pair = await buildBillPair();
        const other = name === 'source' ? 'destination' : 'source';

        await pair.service.update(pair.owner, pair[name].accountId, pair[name].id, { amount });

        expect(pair.stored(pair[name].id)?.amount).toBe(edited);
        expect(pair.stored(pair[other].id)?.amount).toBe(mirrored);
        expect(pair.repos.billPayments.rows[0]).toMatchObject({ amount: 750n, paidOn: '2026-01-10' });
        expect(pair.stored(pair.charge.id)?.amount).toBe(-500n);
      });

      it('leaves the bill payment alone for an unchanged amount or a date edit', async () => {
        const pair = await buildBillPair();

        await pair.service.update(pair.owner, pair.checking.id, pair.source.id, { amount: '-5' });
        await pair.service.update(pair.owner, pair.checking.id, pair.source.id, { date: '2026-01-12', description: 'Out' });

        expect(pair.repos.billPayments.rows[0]).toMatchObject({ amount: 500n, paidOn: '2026-01-10' });
        expect(pair.stored(pair.destination.id)).toMatchObject({ date: '2026-01-10', description: pair.destination.description });
      });

      it('answers 403 to an organization user before any 409', async () => {
        const pair = await buildBillPair(ADMIN);
        pair.account(pair.checking.id).archivedAt = new Date();
        pair.account(pair.savings.id).archivedAt = new Date();

        await expect(pair.service.update(USER, pair.checking.id, pair.source.id, { description: 'x' })).rejects.toThrow(ForbiddenException);
        await expect(pair.service.update(USER, pair.savings.id, pair.destination.id, { amount: '6' })).rejects.toThrow(ForbiddenException);
      });

      it('answers 403 to a user when only the counterpart account is archived', async () => {
        const pair = await buildBillPair(ADMIN);
        pair.account(pair.savings.id).archivedAt = new Date();

        await expect(pair.service.update(USER, pair.checking.id, pair.source.id, { amount: '-6' })).rejects.toThrow(ForbiddenException);
      });

      it('answers the sign-flip 400 to a user before the 403', async () => {
        const pair = await buildBillPair(ADMIN);

        await expect(pair.service.update(USER, pair.checking.id, pair.source.id, { amount: '6' })).rejects.toThrow(BadRequestException);
      });

      it('answers the archived and counterpart-cleared 409s to an admin', async () => {
        const pair = await buildBillPair(ADMIN);
        const statement = await pair.seedStatement(pair.savings.id, '2026-01-31', 0n, true);
        Object.assign(pair.stored(pair.destination.id) as Transaction, { reconciliationId: statement.id });

        expect(await conflictCode(pair.service.update(ADMIN, pair.checking.id, pair.source.id, { amount: '-6' })))
          .toBe(ErrorCodes.TRANSFER_COUNTERPART_CLEARED);

        pair.account(pair.savings.id).archivedAt = new Date();

        expect(await conflictCode(pair.service.update(ADMIN, pair.checking.id, pair.source.id, { amount: '-6' })))
          .toBe(ErrorCodes.ACCOUNT_ARCHIVED);
        expect(pair.repos.billPayments.rows[0]?.amount).toBe(500n);
      });
    });
  });

  describe('a manual transfer mirror', () => {
    it('touches no bill payment', async () => {
      const pair = await buildTransferPair();
      pair.repos.billPayments.rows.push(Object.assign(new BillPayment(), { id: 9, sourceAccountId: pair.savings.id, amount: 500n }));

      await pair.service.update(pair.owner, pair.checking.id, pair.source.id, { amount: '-7' });

      expect(pair.repos.billPayments.rows[0]?.amount).toBe(500n);
    });
  });
});
