import { ConflictException, NotFoundException } from '@nestjs/common';
import { accountArchived } from '../../../src/bank/accounts/account-conflicts.js';
import { accountNotFoundInBody, currencyMismatch } from '../../../src/bank/body-reference-errors.js';
import { Account } from '../../../src/bank/entities/account.entity.js';
import { Transaction } from '../../../src/bank/entities/transaction.entity.js';
import type { TransferInput } from '../../../src/bank/transfers/transfer-body.js';
import { TransferWriter } from '../../../src/bank/transfers/transfer.writer.js';
import { ErrorCodes } from '../../../src/core/http/error-codes.js';
import { buildAccount, PERSONAL } from '../../support/bank/account.js';
import { mysqlError } from '../../support/bank/in-memory/in-memory-where.js';

const CHECKING = buildAccount({ id: 9, name: 'Checking' });
const SAVINGS = buildAccount({ id: 3, name: 'Savings', type: 'investment' });
const INPUT: TransferInput = { destinationId: 3, amount: 15000n, date: '2026-01-10', description: null, notes: null };

type Row = Record<string, unknown>;

interface Options {
  locked?: Account[];
  failOn?: number;
  error?: Error;
}

// A fake transactional manager: writes are staged and only "committed" when the work resolves; the
// write numbered `failOn` throws, as MySQL would.
function fakeDatabase({ locked = [CHECKING, SAVINGS], failOn, error = new Error('write failed') }: Options = {}) {
  const committed: Array<{ entity: string; row: Row }> = [];
  const lockedIds: number[] = [];
  let writes = 0;
  let nextId = 100;
  const transaction = async <R>(work: (manager: unknown) => Promise<R>): Promise<R> => {
    const staged: typeof committed = [];
    const manager = {
      getRepository: (entity: unknown) => ({
        findOne: async ({ where }: { where: { id: number } }) => {
          expect(entity).toBe(Account);
          lockedIds.push(where.id);
          return locked.find((account) => account.id === where.id) ?? null;
        },
        create: (fields: Row) => ({ ...fields }),
        save: async (row: Row) => {
          writes += 1;
          if (writes === failOn) throw error;
          const saved = { ...row, id: nextId++, createdAt: new Date(0), updatedAt: new Date(0) };
          staged.push({ entity: entity === Transaction ? 'transaction' : 'transfer', row: saved });
          return saved;
        },
      }),
    };
    const result = await work(manager);

    committed.push(...staged);
    return result;
  };
  const writer = new TransferWriter({ manager: { transaction } } as never);

  return { writer, committed, lockedIds, transaction };
}

const create = (writer: TransferWriter, input: Partial<TransferInput> = {}) =>
  writer.create(PERSONAL, CHECKING, SAVINGS, { ...INPUT, ...input });

describe('TransferWriter', () => {
  it('writes the transfer and both transactions with opposite signs and default descriptions', async () => {
    const { writer, committed } = fakeDatabase();

    await create(writer);

    expect(committed.map(({ entity }) => entity)).toEqual(['transfer', 'transaction', 'transaction']);
    expect(committed[1]?.row).toMatchObject({
      accountId: 9, amount: -15000n, transferId: 100, date: '2026-01-10', notes: null, description: 'Transfer to Savings', classification: null,
    });
    expect(committed[2]?.row).toMatchObject({
      accountId: 3, amount: 15000n, transferId: 100, date: '2026-01-10', notes: null, description: 'Transfer from Checking', classification: 'application',
    });
  });

  it('classifies an investment source leg as a withdrawal', async () => {
    const { writer, committed } = fakeDatabase();

    await writer.create(PERSONAL, SAVINGS, CHECKING, { ...INPUT, destinationId: 9 });

    expect(committed.slice(1).map(({ row }) => row.classification)).toEqual(['withdrawal', null]);
  });

  it('writes a pair on the caller\'s transaction without locking or checking the accounts', async () => {
    const { writer, committed, lockedIds, transaction } = fakeDatabase();
    const archived = buildAccount({ id: 3, name: 'Old', archivedAt: new Date() });

    const { transfer } = await transaction((manager) =>
      writer.writePair(manager as never, { source: CHECKING, destination: archived }, INPUT));

    expect(transfer.id).toBe(100);
    expect(lockedIds).toEqual([]);
    expect(committed.map(({ entity }) => entity)).toEqual(['transfer', 'transaction', 'transaction']);
    expect(committed[1]?.row).toMatchObject({ accountId: 9, amount: -15000n, description: 'Transfer to Old' });
    expect(committed[2]?.row).toMatchObject({ accountId: 3, amount: 15000n, description: 'Transfer from Checking' });
  });

  it('uses a given description and notes on both sides', async () => {
    const { writer, committed } = fakeDatabase();

    await create(writer, { description: 'Top-up', notes: 'monthly' });

    expect(committed.slice(1).map(({ row }) => [row.description, row.notes])).toEqual([['Top-up', 'monthly'], ['Top-up', 'monthly']]);
  });

  it('cuts a long account name so the default description fits 255 code points', async () => {
    const long = buildAccount({ id: 3, name: 'é'.repeat(255) });
    const { writer, committed } = fakeDatabase({ locked: [CHECKING, long] });

    await create(writer);

    expect([...String(committed[1]?.row.description)]).toHaveLength(255);
  });

  it('answers both sides, each with the other as its counterpart', async () => {
    const { writer } = fakeDatabase();

    const { transfer } = await create(writer);

    expect(transfer.id).toBe(100);
    expect(transfer.source).toMatchObject({ id: 101, amount: '-150.00', payment_generated: false, reconciliation: null });
    expect(transfer.source.transfer).toEqual({
      id: 100,
      schedule_id: null,
      counterpart: {
        transaction_id: 102, account_id: 3, account_name: 'Savings', account_type: 'investment',
        account_archived: false, cleared: false,
      },
    });
    expect(transfer.destination).toMatchObject({ id: 102, amount: '150.00' });
    expect(transfer.destination.transfer.counterpart).toMatchObject({
      transaction_id: 101, account_id: 9, account_name: 'Checking', account_type: 'regular',
    });
  });

  it('locks the accounts in ascending id order, whichever is the source', async () => {
    const forward = fakeDatabase();
    const backward = fakeDatabase();

    await create(forward.writer);
    await backward.writer.create(PERSONAL, SAVINGS, CHECKING, { ...INPUT, destinationId: 9 });

    expect(forward.lockedIds).toEqual([3, 9]);
    expect(backward.lockedIds).toEqual([3, 9]);
  });

  it.each([1, 2, 3])('saves nothing when write %i fails', async (failOn) => {
    const { writer, committed } = fakeDatabase({ failOn });

    await expect(create(writer)).rejects.toThrow('write failed');
    expect(committed).toEqual([]);
  });

  it.each(['ER_LOCK_DEADLOCK', 'ER_LOCK_WAIT_TIMEOUT'])('maps %s to 409 CONCURRENT_UPDATE', async (code) => {
    const { writer } = fakeDatabase({ failOn: 2, error: mysqlError(code) });
    const failure = create(writer);

    await expect(failure).rejects.toThrow(ConflictException);
    await expect(failure).rejects.toMatchObject({ response: { code: ErrorCodes.CONCURRENT_UPDATE } });
  });

  it.each([
    ['source gone', [SAVINGS], new NotFoundException('Not Found')],
    ['destination gone', [CHECKING], accountNotFoundInBody()],
    ['destination archived', [CHECKING, buildAccount({ id: 3, archivedAt: new Date() })], accountNotFoundInBody()],
    ['destination currency changed', [CHECKING, buildAccount({ id: 3, currency: 'USD' })], currencyMismatch()],
    ['source currency changed', [buildAccount({ id: 9, currency: 'USD' }), SAVINGS], currencyMismatch()],
    ['source archived', [buildAccount({ id: 9, archivedAt: new Date() }), SAVINGS], accountArchived()],
  ])('re-checks under the locks: %s', async (_label, locked, expected) => {
    const { writer, committed } = fakeDatabase({ locked });

    await expect(create(writer)).rejects.toMatchObject({ status: expected.getStatus() });
    expect(committed).toEqual([]);
  });
});
