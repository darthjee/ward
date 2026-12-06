import { ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { ErrorCodes } from '../../core/http/error-codes.js';
import { BillPayment } from '../entities/bill-payment.entity.js';
import type { Transaction } from '../entities/transaction.entity.js';
import type { TransactionEdit } from '../transaction.writer.js';
import { ORGANIZATION } from './account.test-support.js';
import { buildTransferPair, type TransferPair } from './support/build-transfer-pair.js';
import { mysqlError } from './support/in-memory-where.js';

type SideName = 'source' | 'destination';

const OTHER: Record<SideName, SideName> = { source: 'destination', destination: 'source' };

const edit = (pair: TransferPair, side: SideName, fields: TransactionEdit) =>
  pair.pairWriter.update(pair.owner, pair[side].accountId, pair.stored(pair[side].id) as Transaction, fields);

const snapshot = (pair: TransferPair) => pair.repos.transactions.rows.map((row) => ({ ...row }));

async function codeOf(promise: Promise<unknown>): Promise<unknown> {
  const error = await promise.catch((caught: unknown) => caught);

  expect(error).toBeInstanceOf(ConflictException);
  return ((error as ConflictException).getResponse() as { code?: string }).code;
}

// Links the side to a finished or an open statement of its account.
async function reconcile(pair: TransferPair, side: SideName, finished: boolean): Promise<number> {
  const statement = await pair.seedStatement(pair[side].accountId, '2026-01-31', 0n, finished);
  (pair.stored(pair[side].id) as Transaction).reconciliationId = statement.id;

  return statement.id;
}

const archive = (pair: TransferPair, accountId: number): void => {
  pair.account(accountId).archivedAt = new Date();
};

const generate = (pair: TransferPair): void => {
  pair.repos.billPayments.rows.push(
    Object.assign(new BillPayment(), { id: 1, sourceAccountId: pair.checking.id, paymentTransactionId: pair.source.id }),
  );
};

describe('TransferPairWriter.update', () => {
  describe('mirrored amount', () => {
    it.each<[SideName, bigint]>([
      ['source', -750n],
      ['destination', 750n],
    ])('writes the negated value on the counterpart when editing the %s', async (side, amount) => {
      const pair = await buildTransferPair();

      const result = await edit(pair, side, { amount });

      expect(pair.stored(pair[side].id)?.amount).toBe(amount);
      expect(pair.stored(pair[OTHER[side]].id)?.amount).toBe(-amount);
      expect(result.transfer).toMatchObject({ id: pair.transfer.id, counterpart: { transaction_id: pair[OTHER[side]].id } });
    });

    it('goes through the service with the parsed amount', async () => {
      const pair = await buildTransferPair();

      await expect(pair.service.update(pair.owner, pair.savings.id, pair.destination.id, { amount: '12.50' }))
        .resolves.toMatchObject({ amount: '12.50' });
      expect(pair.stored(pair.source.id)?.amount).toBe(-1250n);
    });

    it('keeps the date, description and notes of the counterpart', async () => {
      const pair = await buildTransferPair();
      const before = { ...pair.stored(pair.destination.id) };

      await edit(pair, 'source', { amount: -900n, date: '2026-01-12', description: 'Out', notes: 'n' });

      expect(pair.stored(pair.destination.id)).toMatchObject({ date: before.date, description: before.description, notes: before.notes });
      expect(pair.stored(pair.source.id)).toMatchObject({ date: '2026-01-12', description: 'Out', notes: 'n', amount: -900n });
    });
  });

  describe('single-side fields', () => {
    it.each<[SideName, TransactionEdit]>([
      ['source', { date: '2026-01-12' }],
      ['destination', { date: '2026-01-13' }],
      ['source', { description: 'Transfer to Savings', notes: 'a' }],
      ['destination', { description: 'Transfer from Checking', notes: null }],
    ])('changes only the %s side (%o)', async (side, fields) => {
      const pair = await buildTransferPair();
      const other = { ...pair.stored(pair[OTHER[side]].id) };

      await edit(pair, side, fields);

      expect(pair.stored(pair[side].id)).toMatchObject(fields);
      expect(pair.stored(pair[OTHER[side]].id)).toEqual(expect.objectContaining(other));
    });

    it('ignores an archived and cleared counterpart', async () => {
      const pair = await buildTransferPair();
      await reconcile(pair, 'destination', true);
      archive(pair, pair.savings.id);

      await expect(edit(pair, 'source', { date: '2026-01-12', description: 'Tea' })).resolves.toMatchObject({ description: 'Tea' });
    });
  });

  describe('lock matrix', () => {
    it.each<[string, SideName[], string]>([
      ['the edited side is cleared', ['source'], ErrorCodes.TRANSACTION_CLEARED],
      ['the counterpart is cleared', ['destination'], ErrorCodes.TRANSFER_COUNTERPART_CLEARED],
      ['both sides are cleared', ['source', 'destination'], ErrorCodes.TRANSACTION_CLEARED],
    ])('refuses a mirrored amount when %s, writing nothing', async (_label, sides, code) => {
      const pair = await buildTransferPair();
      for (const side of sides) await reconcile(pair, side, true);
      const before = snapshot(pair);

      expect(await codeOf(edit(pair, 'source', { amount: -900n }))).toBe(code);
      expect(snapshot(pair)).toEqual(before);
    });

    it.each<SideName>(['source', 'destination'])('refuses a mirrored amount when the %s account is archived', async (side) => {
      const pair = await buildTransferPair();
      archive(pair, pair[side].accountId);
      const before = snapshot(pair);

      expect(await codeOf(edit(pair, 'source', { amount: -900n }))).toBe(ErrorCodes.ACCOUNT_ARCHIVED);
      expect(snapshot(pair)).toEqual(before);
    });

    it('refuses any edit of a side on an archived account', async () => {
      const pair = await buildTransferPair();
      archive(pair, pair.checking.id);

      expect(await codeOf(edit(pair, 'source', { description: 'Tea' }))).toBe(ErrorCodes.ACCOUNT_ARCHIVED);
    });

    it('refuses a date change on a cleared side', async () => {
      const pair = await buildTransferPair();
      await reconcile(pair, 'source', true);

      expect(await codeOf(edit(pair, 'source', { date: '2026-01-12' }))).toBe(ErrorCodes.TRANSACTION_CLEARED);
    });

    it('accepts an unchanged amount on a cleared pair, without writing the counterpart', async () => {
      const pair = await buildTransferPair();
      await reconcile(pair, 'source', true);
      await reconcile(pair, 'destination', true);
      const save = jest.spyOn(pair.repos.transactions, 'save');

      await expect(edit(pair, 'source', { amount: -500n, date: '2026-01-10', description: 'Tea' }))
        .resolves.toMatchObject({ description: 'Tea', transfer: { counterpart: { cleared: true } } });
      expect(save.mock.calls.map(([row]) => row.id)).toEqual([pair.source.id]);
    });

    it('accepts description and notes on a cleared pair', async () => {
      const pair = await buildTransferPair();
      await reconcile(pair, 'source', true);
      await reconcile(pair, 'destination', true);

      await expect(edit(pair, 'source', { description: 'Tea', notes: 'n' })).resolves.toMatchObject({ notes: 'n' });
    });

    it('changes the magnitude of open-ticked sides, keeping both ticks', async () => {
      const pair = await buildTransferPair();
      const own = await reconcile(pair, 'source', false);
      const other = await reconcile(pair, 'destination', false);

      await edit(pair, 'source', { amount: -900n });

      expect(pair.stored(pair.source.id)).toMatchObject({ amount: -900n, reconciliationId: own });
      expect(pair.stored(pair.destination.id)).toMatchObject({ amount: 900n, reconciliationId: other });
    });

    it.each<[string, TransactionEdit]>([
      ['a date edit', { date: '2026-02-01' }],
      ['a date and amount edit', { date: '2026-02-01', amount: -900n }],
    ])('unticks only the edited side when %s leaves the statement range', async (_label, fields) => {
      const pair = await buildTransferPair();
      await reconcile(pair, 'source', false);
      const other = await reconcile(pair, 'destination', false);

      await expect(edit(pair, 'source', fields)).resolves.toMatchObject({ reconciliation: null });

      expect(pair.stored(pair.source.id)?.reconciliationId).toBeNull();
      expect(pair.stored(pair.destination.id)?.reconciliationId).toBe(other);
    });
  });

  describe('roles and check order', () => {
    const asRole = (role: 'admin' | 'user') => ({ ...ORGANIZATION, role });

    it('lets an organization user edit a linked row, which is not payment-generated', async () => {
      const pair = await buildTransferPair(asRole('user'));

      await expect(edit(pair, 'source', { amount: -900n })).resolves.toMatchObject({ payment_generated: false });
    });

    it.each<[string, TransactionEdit]>([
      ['mirrored', { amount: -900n }],
      ['single-side', { description: 'Tea' }],
    ])('answers ACCOUNT_ARCHIVED before the payment-generated 403 (%s)', async (_label, fields) => {
      const pair = await buildTransferPair(asRole('user'));
      generate(pair);
      archive(pair, pair.checking.id);

      expect(await codeOf(edit(pair, 'source', fields))).toBe(ErrorCodes.ACCOUNT_ARCHIVED);
    });

    it('answers the 403 before TRANSACTION_CLEARED', async () => {
      const pair = await buildTransferPair(asRole('user'));
      generate(pair);
      await reconcile(pair, 'source', true);

      await expect(edit(pair, 'source', { amount: -900n })).rejects.toThrow(ForbiddenException);
    });
  });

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

describe('TransferPairWriter.delete', () => {
  const remove = (pair: TransferPair, side: SideName) => pair.pairWriter.delete(pair.owner, pair[side].accountId, pair[side].id);

  const expectUntouched = (pair: TransferPair): void => {
    expect(pair.repos.transactions.rows).toHaveLength(2);
    expect(pair.repos.transfers.rows).toHaveLength(1);
  };

  it.each<SideName>(['source', 'destination'])('removes both transactions, then the transfer row, from the %s side', async (side) => {
    const pair = await buildTransferPair();
    const transactions = jest.spyOn(pair.repos.transactions, 'delete');
    const transfers = jest.spyOn(pair.repos.transfers, 'delete');

    await remove(pair, side);

    expect(pair.repos.transactions.rows).toEqual([]);
    expect(pair.repos.transfers.rows).toEqual([]);
    expect(transactions).toHaveBeenCalledTimes(1);
    expect(transfers).toHaveBeenCalledWith({ id: pair.transfer.id });
    expect(transactions.mock.invocationCallOrder[0]).toBeLessThan(transfers.mock.invocationCallOrder[0] as number);
  });

  it('is reached through the single-row writer', async () => {
    const pair = await buildTransferPair();

    await pair.writer.delete(pair.owner, pair.savings.id, pair.destination.id);

    expect(pair.repos.transactions.rows).toEqual([]);
    expect(pair.repos.transfers.rows).toEqual([]);
  });

  it.each<[string, SideName[], string]>([
    ['the addressed side is cleared', ['source'], ErrorCodes.TRANSACTION_CLEARED],
    ['the counterpart is cleared', ['destination'], ErrorCodes.TRANSFER_COUNTERPART_CLEARED],
    ['both sides are cleared', ['source', 'destination'], ErrorCodes.TRANSACTION_CLEARED],
  ])('refuses when %s, deleting nothing', async (_label, sides, code) => {
    const pair = await buildTransferPair();
    for (const side of sides) await reconcile(pair, side, true);

    expect(await codeOf(remove(pair, 'source'))).toBe(code);
    expectUntouched(pair);
  });

  it.each<SideName>(['source', 'destination'])('refuses when the %s account is archived, deleting nothing', async (side) => {
    const pair = await buildTransferPair();
    archive(pair, pair[side].accountId);

    expect(await codeOf(remove(pair, 'source'))).toBe(ErrorCodes.ACCOUNT_ARCHIVED);
    expectUntouched(pair);
  });

  it('deletes open-ticked sides with their ticks', async () => {
    const pair = await buildTransferPair();
    await reconcile(pair, 'source', false);
    await reconcile(pair, 'destination', false);

    await remove(pair, 'source');

    expect(pair.repos.transactions.rows).toEqual([]);
  });

  describe('bill-payment guard under the locks', () => {
    it.each<SideName>(['source', 'destination'])('refuses with BILL_PAYMENT_TRANSACTION when the %s row is payment-generated, deleting nothing', async (side) => {
      const pair = await buildTransferPair();
      generate(pair);
      Object.assign(pair.repos.billPayments.rows[0] as BillPayment, side === 'source'
        ? { paymentTransactionId: pair.source.id }
        : { paymentTransactionId: pair.destination.id });

      expect(await codeOf(remove(pair, 'source'))).toBe(ErrorCodes.BILL_PAYMENT_TRANSACTION);
      expectUntouched(pair);
    });

    it('is reached through the single-row writer', async () => {
      const pair = await buildTransferPair();
      generate(pair);

      expect(await codeOf(pair.writer.delete(pair.owner, pair.checking.id, pair.source.id))).toBe(ErrorCodes.BILL_PAYMENT_TRANSACTION);
      expectUntouched(pair);
    });

    it('re-checks after the locks, catching a payment linked after an unlocked pre-read', async () => {
      const pair = await buildTransferPair();
      const delete_ = jest.spyOn(pair.repos.transactions, 'delete');
      pair.manager.transaction.mockImplementationOnce(async (work) => {
        generate(pair);

        return work(pair.manager);
      });

      expect(await codeOf(remove(pair, 'source'))).toBe(ErrorCodes.BILL_PAYMENT_TRANSACTION);
      expect(delete_).not.toHaveBeenCalled();
      expectUntouched(pair);
    });

    it('wins over the cleared check', async () => {
      const pair = await buildTransferPair();
      generate(pair);
      await reconcile(pair, 'source', true);

      expect(await codeOf(remove(pair, 'source'))).toBe(ErrorCodes.BILL_PAYMENT_TRANSACTION);
    });

    it('leaves a manual transfer deletable', async () => {
      const pair = await buildTransferPair();
      pair.repos.billPayments.rows.push(
        Object.assign(new BillPayment(), { id: 1, sourceAccountId: pair.checking.id, chargeTransactionId: 999 }),
      );

      await remove(pair, 'source');

      expect(pair.repos.transactions.rows).toEqual([]);
    });
  });

  it('answers 404 when the transfer row is gone, deleting nothing', async () => {
    const pair = await buildTransferPair();
    pair.repos.transfers.rows.length = 0;

    await expect(remove(pair, 'source')).rejects.toThrow(NotFoundException);
    expect(pair.repos.transactions.rows).toHaveLength(2);
  });

  it.each<[string, (pair: TransferPair) => void]>([
    ['the addressed row is gone', (pair) => pair.repos.transactions.rows.splice(0, 1)],
    ['the counterpart is gone', (pair) => pair.repos.transactions.rows.splice(1, 1)],
    ['the row was unlinked meanwhile', (pair) => Object.assign(pair.stored(pair.source.id) as Transaction, { transferId: null })],
  ])('answers 404 when %s', async (_label, change) => {
    const pair = await buildTransferPair();
    change(pair);

    await expect(remove(pair, 'source')).rejects.toThrow(NotFoundException);
    expect(pair.repos.transfers.rows).toHaveLength(1);
  });

  it('answers CONCURRENT_UPDATE when the re-read transfer id changed, deleting nothing', async () => {
    const pair = await buildTransferPair();
    const read = pair.repos.transactions.findOneBy;
    // The unlocked pre-read goes through the repository the writer was built with, so only the
    // re-read under the locks (through the transaction's manager) sees the relinked row.
    jest.spyOn(pair.repos.transactions, 'findOneBy').mockImplementation(async (where) => {
      const found = await read(where);

      return found && where.id === pair.source.id ? Object.assign(found, { transferId: 99 }) : found;
    });

    expect(await codeOf(pair.writer.delete(pair.owner, pair.checking.id, pair.source.id))).toBe(ErrorCodes.CONCURRENT_UPDATE);
    expectUntouched(pair);
  });

  it('takes the accounts ascending, no statement, the transfer, then the rows ascending', async () => {
    const pair = await buildTransferPair();
    await pair.seedStatement(pair.savings.id, '2026-01-31', 0n);

    await remove(pair, 'destination');

    expect(pair.locks).toEqual([
      `Account:${pair.checking.id}`,
      `Account:${pair.savings.id}`,
      `Transfer:${pair.transfer.id}`,
      `Transaction:${pair.source.id}`,
      `Transaction:${pair.destination.id}`,
    ]);
  });

  it('answers CONCURRENT_UPDATE when picked as a deadlock victim', async () => {
    const pair = await buildTransferPair();
    pair.manager.transaction.mockRejectedValue(mysqlError('ER_LOCK_DEADLOCK'));

    expect(await codeOf(remove(pair, 'source'))).toBe(ErrorCodes.CONCURRENT_UPDATE);
  });
});
