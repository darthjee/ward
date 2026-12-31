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
import { CounterpartTransactionResolver } from '../../../src/bank/transfer-links/counterpart-transaction.resolver.js';
import { TransferLinkWriter } from '../../../src/bank/transfer-links/transfer-link.writer.js';
import { TransferCounterpartQuery } from '../../../src/bank/transfers/transfer-counterpart.query.js';
import { TransferPairWriter } from '../../../src/bank/transfers/transfer-pair.writer.js';
import { createTestDataSource, resetDatabase } from '../../support/database/integration/test-data-source.js';

const ALICE = { kind: 'user', userId: 1 } as const;
const ROUNDS = 5;
const settle = (ms = 300): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

type Rejection = { status?: number; response?: { code?: string; reason?: string; side?: string } };

// `undefined` for a raw (unmapped) database error, so it never passes for an HTTP status.
const statusOf = (result: PromiseSettledResult<unknown>): number | undefined =>
  result.status === 'fulfilled' ? 200 : (result.reason as Rejection).status;

describe('linking and unlinking existing transactions as transfers (MySQL)', () => {
  let ds: DataSource;
  let accounts: Repository<Account>;
  let transactions: Repository<Transaction>;
  let transfers: Repository<Transfer>;
  let linkWriter: TransferLinkWriter;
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

  async function insertRow(amount: bigint, accountId?: number): Promise<Transaction> {
    return transactions.save(transactions.create({
      accountId: accountId ?? (await insertAccount()).id,
      date: '2026-01-12',
      amount,
      description: 'T',
      notes: null,
      sentToAccountantAt: null,
      reconciliationId: null,
      transferId: null,
    }));
  }

  const link = (self: Transaction, other: Transaction) => linkWriter.link(ALICE, self.accountId, self.id, other.id);
  const unlink = (row: Transaction) => linkWriter.unlink(ALICE, row.accountId, row.id);
  const transferIdOf = async (row: Transaction): Promise<number | null> => (await transactions.findOneByOrFail({ id: row.id })).transferId;

  async function linkedPair(): Promise<[Transaction, Transaction, number]> {
    const source = await insertRow(-10000n);
    const destination = await insertRow(10000n);
    const { transfer } = await link(source, destination);

    return [source, destination, transfer.id];
  }

  beforeAll(async () => {
    ds = await createTestDataSource();
    accounts = ds.getRepository(Account);
    transactions = ds.getRepository(Transaction);
    transfers = ds.getRepository(Transfer);

    const reconciliations = ds.getRepository(Reconciliation);
    const registry = new AccountTypeRegistry([new RegularAccountHandler()]);
    const paymentGenerated = new PaymentGeneratedQuery(ds.getRepository(BillPayment));
    const query = new ReconciliationQuery(reconciliations, transactions);
    const counterpartQuery = new TransferCounterpartQuery(transactions);
    const billLinks = new BillLinkQuery(ds.getRepository(BillPayment));
    const pairWriter = new TransferPairWriter(transactions, paymentGenerated, query, registry, counterpartQuery, billLinks);
    const writer = new TransactionWriter(transactions, paymentGenerated, query, registry, counterpartQuery, billLinks, pairWriter);
    const owned = { findOwned: async (_owner: unknown, id: number) => accounts.findOneByOrFail({ id, userId: 1 }) };

    linkWriter = new TransferLinkWriter(transactions, new CounterpartTransactionResolver(transactions), paymentGenerated, query, counterpartQuery);
    service = new TransactionService(transactions, owned as never, registry, {} as never, writer, counterpartQuery, pairWriter, paymentGenerated,
      new CategoryService(ds.getRepository(Category), transactions), billLinks);
  });

  beforeEach(async () => {
    await resetDatabase(ds);
    await ds.runMigrations();
  });

  afterAll(async () => {
    await ds.destroy();
  });

  it('links and unlinks, touching only transfer_id and the transfer row', async () => {
    const [source, destination, transferId] = await linkedPair();

    expect([await transferIdOf(source), await transferIdOf(destination)]).toEqual([transferId, transferId]);

    await unlink(destination);

    expect([await transferIdOf(source), await transferIdOf(destination)]).toEqual([null, null]);
    expect(await transfers.countBy({ id: transferId })).toBe(0);
    expect((await transactions.findOneByOrFail({ id: source.id })).amount).toBe(-10000n);
  });

  it.each([
    ['the same path row (A↔B and A↔C)', 'self'],
    ['the same counterpart (B↔A and C↔A)', 'counterpart'],
  ])('lets exactly one of two concurrent links of %s win', async (_label, side) => {
    for (let round = 0; round < ROUNDS; round += 1) {
      const a = await insertRow(-10000n);
      const b = await insertRow(10000n);
      const c = await insertRow(10000n);
      const requests = side === 'self' ? [() => link(a, b), () => link(a, c)] : [() => link(b, a), () => link(c, a)];

      const results = await Promise.allSettled(requests.map((run) => run()));

      expect(results.map(statusOf).sort()).toEqual([200, 409]);
      const rejected = results.find((result) => result.status === 'rejected') as PromiseRejectedResult;
      expect((rejected.reason as Rejection).response).toMatchObject({ code: 'TRANSACTION_NOT_LINKABLE', reason: 'already_linked', side });
      expect(await transfers.count()).toBe(round + 1);
    }
  });

  it('serializes an unlink with a mirrored PATCH of the pair', async () => {
    for (let round = 0; round < ROUNDS; round += 1) {
      const [source, destination, transferId] = await linkedPair();
      const editing = () => service.update(ALICE, destination.accountId, destination.id, { amount: '300.00' });

      const [unlinked, edited] = await Promise.allSettled([unlink(source), editing()]);

      expect(unlinked.status).toBe('fulfilled');
      expect([200, 404, 409]).toContain(statusOf(edited));
      expect([await transferIdOf(source), await transferIdOf(destination)]).toEqual([null, null]);
      expect(await transfers.countBy({ id: transferId })).toBe(0);
    }
  });

  it('never answers 500 nor leaves a dangling link when an unlink races a delete of the pair', async () => {
    for (let round = 0; round < ROUNDS; round += 1) {
      const [source, destination, transferId] = await linkedPair();
      const unlinking = () => unlink(source);
      const deleting = () => service.delete(ALICE, destination.accountId, destination.id);
      const ordered = round % 2 === 0 ? [unlinking, deleting] : [deleting, unlinking];

      const results = await Promise.allSettled(ordered.map((run) => run()));
      const [unlinked, deleted] = round % 2 === 0 ? results : [...results].reverse();

      expect([200, 404, 409]).toContain(statusOf(unlinked as PromiseSettledResult<unknown>));
      expect([200, 404, 409]).toContain(statusOf(deleted as PromiseSettledResult<unknown>));
      expect(results.some((result) => result.status === 'fulfilled')).toBe(true);
      expect(await transfers.countBy({ id: transferId })).toBe(0);
      expect(await transactions.countBy({ transferId })).toBe(0);
    }
  });

  it('re-checks a counterpart account archived by a write the link waited for', async () => {
    const source = await insertRow(-10000n);
    const destination = await insertRow(10000n);
    const runner = ds.createQueryRunner();
    await runner.startTransaction();
    await runner.manager.getRepository(Account).findOne({ where: { id: destination.accountId }, lock: { mode: 'pessimistic_write' } });

    const outcome = Promise.allSettled([link(source, destination)]);
    await settle();
    await runner.manager.getRepository(Account).update({ id: destination.accountId }, { archivedAt: new Date() });
    await runner.commitTransaction();
    await runner.release();

    const [result] = await outcome;
    expect(result).toMatchObject({ status: 'rejected', reason: { status: 422, response: { code: 'TRANSACTION_NOT_FOUND' } } });
    expect(await transfers.count()).toBe(0);
    expect([await transferIdOf(source), await transferIdOf(destination)]).toEqual([null, null]);
  });

  it('holds the counterpart account share lock until the link commits', async () => {
    const source = await insertRow(-10000n);
    const destination = await insertRow(10000n);
    const runner = ds.createQueryRunner();
    await runner.startTransaction();
    // Holding the path row lock parks the link after both account locks.
    await runner.manager.getRepository(Transaction).findOne({ where: { id: source.id }, lock: { mode: 'pessimistic_write' } });

    const linking = link(source, destination);
    await settle();
    const archiving = ds.transaction(async (manager) => {
      await manager.getRepository(Account).findOne({ where: { id: destination.accountId }, lock: { mode: 'pessimistic_write' } });
      await manager.getRepository(Account).update({ id: destination.accountId }, { archivedAt: new Date() });
      return Date.now();
    });
    await settle();
    const released = Date.now();
    await runner.commitTransaction();
    await runner.release();

    const { transfer } = await linking;
    expect(await archiving).toBeGreaterThanOrEqual(released);
    expect(await transferIdOf(destination)).toBe(transfer.id);
  });

  it('rejects another owner\'s counterpart with the uniform 422 without waiting on its account lock', async () => {
    const source = await insertRow(-10000n);
    const foreign = await insertRow(10000n);
    await accounts.update({ id: foreign.accountId }, { userId: 2 });
    const runner = ds.createQueryRunner();
    await runner.startTransaction();
    // The other owner holds its account row: a link that tried to lock it would wait here.
    await runner.manager.getRepository(Account).findOne({ where: { id: foreign.accountId }, lock: { mode: 'pessimistic_write' } });

    try {
      const [result] = await Promise.allSettled([link(source, foreign)]);

      expect(statusOf(result)).toBe(422);
      expect((result as PromiseRejectedResult).reason.response).toMatchObject({ code: 'TRANSACTION_NOT_FOUND' });
    } finally {
      await runner.commitTransaction();
      await runner.release();
    }

    expect(await transferIdOf(source)).toBeNull();
    expect(await transfers.count()).toBe(0);
  });
});
