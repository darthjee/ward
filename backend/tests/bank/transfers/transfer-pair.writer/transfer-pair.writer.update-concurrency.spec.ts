import { NotFoundException } from '@nestjs/common';
import type { Transaction } from '../../../../src/bank/entities/transaction.entity.js';
import type { TransactionEdit } from '../../../../src/bank/transactions/transaction.writer.js';
import { ErrorCodes } from '../../../../src/core/http/error-codes.js';
import { mysqlError } from '../../../support/bank/in-memory/in-memory-where.js';
import { buildTransferPair } from '../../../support/bank/transfers/build-transfer-pair.js';
import { codeOf, edit, snapshot } from '../../../support/bank/transfers/transfer-pair.helpers.js';

// `TransferPairWriter.update`: missing or changed parts and the lock order. The rest of `update`
// lives in `transfer-pair.writer.spec.ts`.

describe('TransferPairWriter.update', () => {
  describe('missing or changed parts', () => {
    it.each<[string, TransactionEdit]>([
      ['mirrored', { amount: -900n }],
      ['single-side', { description: 'Tea' }],
    ])('answers 404 when the transfer row is gone (%s)', async (_label, fields) => {
      const pair = await buildTransferPair();
      pair.repos.transfers.rows.length = 0;

      await expect(edit(pair, 'source', fields)).rejects.toThrow(NotFoundException);
    });

    it('answers 404 when the counterpart is gone', async () => {
      const pair = await buildTransferPair();
      await pair.repos.transactions.delete({ id: pair.destination.id });

      await expect(edit(pair, 'source', { amount: -900n })).rejects.toThrow(NotFoundException);
      expect(pair.stored(pair.source.id)?.amount).toBe(-500n);
    });

    it.each<[string, TransactionEdit]>([
      ['mirrored', { amount: -900n }],
      ['single-side', { description: 'Tea' }],
    ])('answers 404 when the addressed row is gone (%s)', async (_label, fields) => {
      const pair = await buildTransferPair();
      const row = pair.stored(pair.source.id) as Transaction;
      await pair.repos.transactions.delete({ id: pair.source.id });

      await expect(pair.pairWriter.update(pair.owner, row.accountId, row, fields)).rejects.toThrow(NotFoundException);
    });

    it.each<[string, TransactionEdit]>([
      ['mirrored', { amount: -900n }],
      ['single-side', { description: 'Tea' }],
    ])('answers CONCURRENT_UPDATE when the re-read transfer id changed (%s)', async (_label, fields) => {
      const pair = await buildTransferPair();
      const row = pair.stored(pair.source.id) as Transaction;
      const read = pair.repos.transactions.findOneBy;
      jest.spyOn(pair.repos.transactions, 'findOneBy').mockImplementation(async (where) => {
        const found = await read(where);

        return found && where.id === row.id ? Object.assign(found, { transferId: 99 }) : found;
      });
      const before = snapshot(pair);

      expect(await codeOf(pair.pairWriter.update(pair.owner, row.accountId, row, fields))).toBe(ErrorCodes.CONCURRENT_UPDATE);
      expect(snapshot(pair)).toEqual(before);
    });

    it('answers CONCURRENT_UPDATE when picked as a deadlock victim', async () => {
      const pair = await buildTransferPair();
      pair.manager.transaction.mockRejectedValue(mysqlError('ER_LOCK_DEADLOCK'));

      expect(await codeOf(edit(pair, 'source', { amount: -900n }))).toBe(ErrorCodes.CONCURRENT_UPDATE);
    });
  });

  describe('lock order', () => {
    it('takes accounts ascending, the edited statement, the transfer, then the rows ascending', async () => {
      const pair = await buildTransferPair();
      await pair.seedStatement(pair.checking.id, '2026-01-31', 0n);
      const statement = await pair.seedStatement(pair.savings.id, '2026-01-31', 0n);

      await edit(pair, 'destination', { amount: 900n, date: '2026-01-12' });

      expect(pair.locks).toEqual([
        `Account:${pair.checking.id}`,
        `Account:${pair.savings.id}`,
        `Reconciliation:${statement.id}`,
        `Transfer:${pair.transfer.id}`,
        `Transaction:${pair.source.id}`,
        `Transaction:${pair.destination.id}`,
      ]);
    });

    it('takes no statement lock for a mirrored amount alone', async () => {
      const pair = await buildTransferPair();
      await pair.seedStatement(pair.savings.id, '2026-01-31', 0n);

      await edit(pair, 'destination', { amount: 900n });

      expect(pair.locks.filter((lock) => lock.startsWith('Reconciliation'))).toEqual([]);
    });

    it('locks only the edited account and row, around the transfer, for a single-side edit', async () => {
      const pair = await buildTransferPair();
      const statement = await pair.seedStatement(pair.savings.id, '2026-01-31', 0n);

      await edit(pair, 'destination', { date: '2026-01-12' });

      expect(pair.locks).toEqual([
        `Account:${pair.savings.id}`,
        `Reconciliation:${statement.id}`,
        `Transfer:${pair.transfer.id}`,
        `Transaction:${pair.destination.id}`,
      ]);
    });
  });
});
