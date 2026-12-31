import type { DataSource, Repository } from 'typeorm';
import { AccountTypeRegistry } from '../../../src/bank/account-types/account-type.registry.js';
import { RegularAccountHandler } from '../../../src/bank/account-types/regular-account.handler.js';
import { CategoryService } from '../../../src/bank/categories/category.service.js';
import { Account } from '../../../src/bank/entities/account.entity.js';
import { BillPayment } from '../../../src/bank/entities/bill-payment.entity.js';
import { Category } from '../../../src/bank/entities/category.entity.js';
import { Reconciliation } from '../../../src/bank/entities/reconciliation.entity.js';
import { Transaction } from '../../../src/bank/entities/transaction.entity.js';
import { Transfer } from '../../../src/bank/entities/transfer.entity.js';
import { ReconciliationQuery } from '../../../src/bank/reconciliations/reconciliation.query.js';
import { BillLinkQuery } from '../../../src/bank/transactions/bill-link.query.js';
import { PaymentGeneratedQuery } from '../../../src/bank/transactions/payment-generated.query.js';
import { TransactionService } from '../../../src/bank/transactions/transaction.service.js';
import { TransactionWriter } from '../../../src/bank/transactions/transaction.writer.js';
import { TransferCounterpartQuery } from '../../../src/bank/transfers/transfer-counterpart.query.js';
import { TransferPairWriter } from '../../../src/bank/transfers/transfer-pair.writer.js';
import { createTestDataSource, resetDatabase } from '../../support/database/integration/test-data-source.js';

const ALICE = { kind: 'user', userId: 1 } as const;
const ROUNDS = 5;
const settle = (ms = 300): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

interface Pair {
  source: Transaction;
  destination: Transaction;
  transferId: number;
}

// `undefined` for a raw (unmapped) database error, so it never passes for an HTTP status.
const statusOf = (result: PromiseSettledResult<unknown>): number | undefined =>
  result.status === 'fulfilled' ? 200 : (result.reason as { status?: number }).status;

describe('linked transfer edit and delete (MySQL)', () => {
  let ds: DataSource;
  let accounts: Repository<Account>;
  let reconciliations: Repository<Reconciliation>;
  let transactions: Repository<Transaction>;
  let transfers: Repository<Transfer>;
  let service: TransactionService;

  async function insertAccount(): Promise<Account> {
    return accounts.save(accounts.create({
      userId: 1,
      organizationId: null,
      type: 'regular',
      name: `Account ${Math.random()}`,
      currency: 'BRL',
      openingDate: '2026-01-01',
      openingBalance: 0n,
      archivedAt: null,
    }));
  }

  async function insertPair(): Promise<Pair> {
    const transferId = (await transfers.save(transfers.create({}))).id;
    const insertLeg = async (amount: bigint): Promise<Transaction> => transactions.save(transactions.create({
      accountId: (await insertAccount()).id,
      date: '2026-01-12',
      amount,
      description: 'T',
      notes: null,
      sentToAccountantAt: null,
      reconciliationId: null,
      transferId,
    }));

    return { source: await insertLeg(-10000n), destination: await insertLeg(10000n), transferId };
  }

  const edit = (leg: Transaction, amount: string) => service.update(ALICE, leg.accountId, leg.id, { amount });
  const remove = (leg: Transaction) => service.delete(ALICE, leg.accountId, leg.id);
  const amountOf = async (leg: Transaction): Promise<bigint> => (await transactions.findOneByOrFail({ id: leg.id })).amount;
  const counts = async (pair: Pair): Promise<[number, number]> =>
    [await transactions.countBy({ transferId: pair.transferId }), await transfers.countBy({ id: pair.transferId })];

  beforeAll(async () => {
    ds = await createTestDataSource();
    accounts = ds.getRepository(Account);
    reconciliations = ds.getRepository(Reconciliation);
    transactions = ds.getRepository(Transaction);
    transfers = ds.getRepository(Transfer);

    const registry = new AccountTypeRegistry([new RegularAccountHandler()]);
    const counterpartQuery = new TransferCounterpartQuery(transactions);
    const paymentGenerated = new PaymentGeneratedQuery(ds.getRepository(BillPayment));
    const collaborators = [
      paymentGenerated,
      new ReconciliationQuery(reconciliations, transactions),
      registry,
      counterpartQuery,
      new BillLinkQuery(ds.getRepository(BillPayment)),
    ] as const;
    const pairWriter = new TransferPairWriter(transactions, ...collaborators);
    const writer = new TransactionWriter(transactions, ...collaborators, pairWriter);
    const owned = { findOwned: async (_owner: unknown, id: number) => accounts.findOneByOrFail({ id, userId: 1 }) };

    service = new TransactionService(transactions, owned as never, registry, {} as never, writer, counterpartQuery, pairWriter, paymentGenerated,
      new CategoryService(ds.getRepository(Category), transactions), new BillLinkQuery(ds.getRepository(BillPayment)));
  });

  beforeEach(async () => {
    await resetDatabase(ds);
    await ds.runMigrations();
  });

  afterAll(async () => {
    await ds.destroy();
  });

  it('serializes two mirrored edits of one pair, one from each side, without losing a mirror', async () => {
    for (let round = 0; round < ROUNDS; round += 1) {
      const pair = await insertPair();

      const results = await Promise.allSettled([edit(pair.source, '-200.00'), edit(pair.destination, '300.00')]);

      expect(results.map(statusOf)).toEqual([200, 200]);
      const amount = await amountOf(pair.destination);
      expect(await amountOf(pair.source)).toBe(-amount);
      expect([20000n, 30000n]).toContain(amount);
    }
  });

  it('decides on what a waited-for write committed, not on the state before the locks', async () => {
    const pair = await insertPair();
    const runner = ds.createQueryRunner();
    await runner.startTransaction();
    await runner.manager.getRepository(Account).findOne({ where: { id: pair.destination.accountId }, lock: { mode: 'pessimistic_write' } });

    const outcome = Promise.allSettled([edit(pair.source, '-200.00')]);
    await settle();
    const statement = await runner.manager.getRepository(Reconciliation).save(reconciliations.create({
      accountId: pair.destination.accountId, statementDate: '2026-01-31', statementBalance: 0n, reconciledAt: new Date(),
    }));
    await runner.manager.getRepository(Transaction).update({ id: pair.destination.id }, { reconciliationId: statement.id });
    await runner.commitTransaction();
    await runner.release();

    const [result] = await outcome;
    expect(result).toMatchObject({ status: 'rejected', reason: { status: 409, response: { code: 'TRANSFER_COUNTERPART_CLEARED' } } });
    expect(await amountOf(pair.source)).toBe(-10000n);
    expect(await amountOf(pair.destination)).toBe(10000n);
  });

  it('never answers 500 nor leaves half a pair when a mirrored edit races a DELETE', async () => {
    for (let round = 0; round < ROUNDS; round += 1) {
      const pair = await insertPair();
      const editing = () => edit(pair.source, '-200.00');
      const deleting = () => remove(pair.destination);
      const ordered = round % 2 === 0 ? [editing, deleting] : [deleting, editing];

      const results = await Promise.allSettled(ordered.map((run) => run()));
      const [edited, deleted] = round % 2 === 0 ? results : [...results].reverse();

      expect([200, 404, 409]).toContain(statusOf(edited as PromiseSettledResult<unknown>));
      expect([200, 409]).toContain(statusOf(deleted as PromiseSettledResult<unknown>));

      if (deleted?.status === 'fulfilled') {
        expect(await counts(pair)).toEqual([0, 0]);
      } else {
        expect(await counts(pair)).toEqual([2, 1]);
        expect(await amountOf(pair.source)).toBe(-await amountOf(pair.destination));
      }
    }
  });

  it('answers 404 to a mirrored edit that waited for the DELETE of its pair', async () => {
    const pair = await insertPair();
    const runner = ds.createQueryRunner();
    await runner.startTransaction();
    await runner.manager.getRepository(Account).findOne({ where: { id: pair.source.accountId }, lock: { mode: 'pessimistic_write' } });

    const outcome = Promise.allSettled([edit(pair.source, '-200.00')]);
    await settle();
    await runner.manager.getRepository(Transaction).delete({ transferId: pair.transferId });
    await runner.manager.getRepository(Transfer).delete({ id: pair.transferId });
    await runner.commitTransaction();
    await runner.release();

    expect((await outcome).map(statusOf)).toEqual([404]);
  });

  it('deletes the transactions before the transfer row, as the ON DELETE RESTRICT key demands', async () => {
    const pair = await insertPair();

    await expect(transfers.delete({ id: pair.transferId })).rejects.toThrow();
    await remove(pair.source);

    expect(await counts(pair)).toEqual([0, 0]);
  });
});
