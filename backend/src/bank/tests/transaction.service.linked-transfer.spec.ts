import { BadRequestException } from '@nestjs/common';
import { buildAccount, ORGANIZATION, PERSONAL } from './account.test-support.js';
import { Transaction } from '../entities/transaction.entity.js';
import { buildTransferPair } from './support/build-transfer-pair.js';
import { buildStatement, buildTransaction, conflictCode, setupTransactionService } from './support/transaction-service-setup.js';
import { ErrorCodes } from '../../core/error-codes.js';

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

      expect(single).toHaveBeenCalledWith(PERSONAL, 1, 5, { amount: 1200n, date: undefined, description: undefined, notes: undefined });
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
});
