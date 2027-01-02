import type { DataSource, Repository } from 'typeorm';
import { Account } from '../../../src/bank/entities/account.entity.js';
import { Transaction } from '../../../src/bank/entities/transaction.entity.js';
import { HistoryQuery } from '../../../src/bank/history/history.query.js';
import type { TransactionClassification } from '../../../src/bank/transactions/transaction-classification.js';
import { useMigratedDataSource } from '../../support/database/integration/migrated-data-source.js';

describe('investment history SQL (MySQL)', () => {
  const dataSource = useMigratedDataSource();
  let ds: DataSource;
  let transactions: Repository<Transaction>;
  let query: HistoryQuery;

  beforeAll(() => {
    ds = dataSource();
    transactions = ds.getRepository(Transaction);
    query = new HistoryQuery(transactions);
  });

  async function insertAccount(name: string): Promise<number> {
    const accounts = ds.getRepository(Account);
    const account = await accounts.save(accounts.create({
      userId: 1, organizationId: null, type: 'investment', name, currency: 'BRL', openingDate: '2026-01-01', openingBalance: 0n,
    }));

    return account.id;
  }

  async function insertRow(
    accountId: number,
    date: string,
    amount: bigint,
    classification: TransactionClassification | null = null,
  ): Promise<void> {
    await transactions.save(transactions.create({ accountId, date, amount, classification, description: 'Row' }));
  }

  it('sums each date of the range and only its applications and withdrawals as flows', async () => {
    const id = await insertAccount('Fund');
    const other = await insertAccount('Other');
    await insertRow(id, '2025-12-31', 7n, 'application');
    await insertRow(id, '2026-01-02', 1000n, 'application');
    await insertRow(id, '2026-01-02', -300n, 'withdrawal');
    await insertRow(id, '2026-01-02', 20n, 'yield');
    await insertRow(id, '2026-01-02', 5n, 'other');
    await insertRow(id, '2026-01-02', 3n);
    await insertRow(id, '2026-01-01', 50n, 'yield');
    await insertRow(id, '2026-02-01', 9n, 'application');
    await insertRow(other, '2026-01-02', 999n, 'application');

    await expect(query.dateTotals(id, '2026-01-01', '2026-01-31')).resolves.toEqual([
      { date: '2026-01-01', total: 50n, externalFlow: 0n },
      { date: '2026-01-02', total: 728n, externalFlow: 700n },
    ]);
  });

  it('keeps sums beyond the float precision exact', async () => {
    const id = await insertAccount('Large');
    await insertRow(id, '2026-01-02', 9_007_199_254_740_993n, 'application');
    await insertRow(id, '2026-01-02', 2n, 'application');

    await expect(query.dateTotals(id, '2026-01-01', '2026-01-31')).resolves.toEqual([
      { date: '2026-01-02', total: 9_007_199_254_740_995n, externalFlow: 9_007_199_254_740_995n },
    ]);
  });

  it('reads the latest transaction date of the account, or null without any', async () => {
    const id = await insertAccount('Fund');
    const empty = await insertAccount('Empty');
    await insertRow(id, '2026-03-01', 1n);
    await insertRow(id, '2026-01-02', 1n);

    await expect(query.latestDate(id)).resolves.toBe('2026-03-01');
    await expect(query.latestDate(empty)).resolves.toBeNull();
    await expect(query.dateTotals(empty, '2026-01-01', '2026-01-31')).resolves.toEqual([]);
  });
});
