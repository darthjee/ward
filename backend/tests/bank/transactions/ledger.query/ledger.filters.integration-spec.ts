import type { DataSource, Repository } from 'typeorm';
import { Account } from '../../../../src/bank/entities/account.entity.js';
import { Transaction } from '../../../../src/bank/entities/transaction.entity.js';
import { LedgerQuery } from '../../../../src/bank/transactions/ledger.query.js';
import type { OwnerScope } from '../../../../src/core/owner/owner-context.js';
import { createTestDataSource, resetDatabase } from '../../../support/database/integration/test-data-source.js';

const ALICE: OwnerScope = { kind: 'user', userId: 1 };

describe('bank ledger filter SQL (MySQL)', () => {
  let ds: DataSource;
  let accounts: Repository<Account>;
  let transactions: Repository<Transaction>;
  let ledger: LedgerQuery;

  async function insertAccount(fields: Partial<Account> = {}): Promise<Account> {
    return accounts.save(accounts.create({
      userId: 1,
      organizationId: null,
      type: 'regular',
      name: `Account ${Math.random()}`,
      currency: 'BRL',
      openingDate: '2026-11-01',
      openingBalance: 0n,
      ...fields,
    }));
  }

  async function insertTransaction(accountId: number, date: string, amount: bigint): Promise<Transaction> {
    return transactions.save(transactions.create({ accountId, date, amount, description: `${date} ${amount}` }));
  }

  beforeAll(async () => {
    ds = await createTestDataSource();
    accounts = ds.getRepository(Account);
    transactions = ds.getRepository(Transaction);
    ledger = new LedgerQuery(transactions);
  });

  beforeEach(async () => {
    await resetDatabase(ds);
    await ds.runMigrations();
  });

  afterAll(async () => {
    await ds.destroy();
  });

  // Day d (1..120) has amount d; every even day is a "Rent" row, hidden rows are the odd ones.
  async function seed(): Promise<Account> {
    const account = await insertAccount({ openingDate: '2026-01-01', openingBalance: 100n });
    for (let day = 1; day <= 120; day++) {
      const date = new Date(Date.UTC(2026, 0, day)).toISOString().slice(0, 10);
      await transactions.save(transactions.create({
        accountId: account.id, date, amount: BigInt(day), description: day % 2 === 0 ? 'Rent' : 'Food',
      }));
    }
    return account;
  }

  const balanceOfDay = (day: number): bigint => 100n + BigInt((day * (day + 1)) / 2);

  it('keeps the full-ledger balance on the first, middle and last filtered pages', async () => {
    const account = await seed();
    const filter = { q: 'rent' };

    expect(await ledger.count(account.id, filter)).toBe(60);

    const pages = [
      await ledger.page(ALICE, account, 1, 25, filter),
      await ledger.page(ALICE, account, 2, 25, filter),
      await ledger.page(ALICE, account, 3, 25, filter),
    ];

    expect(pages.map((page) => page.length)).toEqual([25, 25, 10]);
    expect(pages.flat().map((row) => Number(row.amount))).toEqual(Array.from({ length: 60 }, (_, index) => 120 - index * 2));
    pages.flat().forEach((row) => expect(row.balance).toBe(balanceOfDay(Number(row.amount))));
    expect(await ledger.page(ALICE, account, 4, 25, filter)).toEqual([]);
  });

  it('applies inclusive date bounds, combined with the text, without changing balances', async () => {
    const account = await seed();
    const range = { dateFrom: '2026-01-10', dateTo: '2026-01-14' };

    expect(await ledger.count(account.id, range)).toBe(5);
    expect(await ledger.count(account.id, { ...range, q: 'RENT' })).toBe(3);
    expect((await ledger.page(ALICE, account, 1, 50, { ...range, q: 'food' })).map((row) => row.balance))
      .toEqual([balanceOfDay(13), balanceOfDay(11)]);
    expect((await ledger.page(ALICE, account, 1, 50, { dateFrom: '2026-01-10', dateTo: '2026-01-10' }))
      .map((row) => row.balance)).toEqual([balanceOfDay(10)]);
    expect(await ledger.count(account.id, { dateFrom: '2026-04-30' })).toBe(1);
    expect(await ledger.count(account.id, { dateTo: '2026-01-01' })).toBe(1);
  });

  it('counts hidden rows dated before the anchor in the balances', async () => {
    const account = await insertAccount({ openingDate: '2026-11-01', openingBalance: 1000n });
    await insertTransaction(account.id, '2026-10-05', 500n);
    await insertTransaction(account.id, '2026-11-02', 7n);

    const rows = await ledger.page(ALICE, account, 1, 50, { dateFrom: '2026-11-01' });

    expect(rows.map((row) => row.balance)).toEqual([1007n]);
    expect(await ledger.openingEffective(account)).toBe(500n);
  });

  it('matches %, _ and quotes literally, in description, notes and counterparty only', async () => {
    const account = await insertAccount();
    const save = (fields: Partial<Transaction>) => transactions.save(
      transactions.create({ accountId: account.id, date: '2026-11-02', amount: 1n, description: 'plain', ...fields }),
    );
    const percent = await save({ description: '100% sure' });
    const underscore = await save({ notes: 'a_b' });
    const quote = await save({ counterparty: "O'Brien" });
    await save({ description: 'axb 1000' });
    const search = async (q: string) => (await ledger.page(ALICE, account, 1, 50, { q })).map((row) => row.id);

    expect(await search('%')).toEqual([percent.id]);
    expect(await search('_')).toEqual([underscore.id]);
    expect(await search("o'brien")).toEqual([quote.id]);
    expect(await search(account.name)).toEqual([]);
    expect(await ledger.count(account.id, { q: '0%' })).toBe(1);
  });
});
