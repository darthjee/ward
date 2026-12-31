import type { Repository } from 'typeorm';
import { CardStatementBalancesQuery } from '../../../../src/bank/bills/card-statement-balances.query.js';
import { balanceAt } from '../../../../src/bank/card-cycle.js';
import { Account } from '../../../../src/bank/entities/account.entity.js';
import { Transaction } from '../../../../src/bank/entities/transaction.entity.js';
import { insertAccount } from '../../../support/bank/bills/bill-payments-setup.js';
import { useMigratedDataSource } from '../../../support/database/integration/migrated-data-source.js';

describe('card closing balances (MySQL)', () => {
  const dataSource = useMigratedDataSource();
  let accounts: Repository<Account>;
  let transactions: Repository<Transaction>;
  let query: CardStatementBalancesQuery;

  beforeAll(() => {
    accounts = dataSource().getRepository(Account);
    transactions = dataSource().getRepository(Transaction);
    query = new CardStatementBalancesQuery(transactions);
  });

  const spend = (accountId: number, date: string, amount: bigint) =>
    transactions.save(transactions.create({ accountId, date, amount, description: `${date} ${amount}` }));

  // Cards open on 2026-01-01 with a zero balance.
  it('sums several cards in one call, anchored at the opening date and bounded by the closing date', async () => {
    const visa = await insertAccount(accounts, 'credit_card');
    const master = await insertAccount(accounts, 'credit_card');
    const unused = await insertAccount(accounts, 'credit_card');
    const other = await insertAccount(accounts, 'credit_card');
    await spend(visa.id, '2025-12-31', -999n);
    await spend(visa.id, '2026-01-01', -100n);
    await spend(visa.id, '2026-01-20', -10n);
    await spend(visa.id, '2026-01-20', -5n);
    await spend(visa.id, '2026-02-06', -7n);
    await spend(master.id, '2026-01-02', 30n);
    await spend(other.id, '2026-01-02', -1n);

    const totals = await query.dailyTotals([visa, master, unused], '2026-02-05');

    expect([...totals.keys()].sort()).toEqual([visa.id, master.id].sort());
    expect(totals.get(visa.id)?.sort((a, b) => a.date.localeCompare(b.date))).toEqual([
      { date: '2026-01-01', total: -100n },
      { date: '2026-01-20', total: -15n },
    ]);
    expect(totals.get(master.id)).toEqual([{ date: '2026-01-02', total: 30n }]);
  });

  it('sees a backfill dated on or before closing, and not one dated after it', async () => {
    const visa = await insertAccount(accounts, 'credit_card');
    await spend(visa.id, '2026-01-02', -100n);
    const balance = async (): Promise<bigint> => {
      const totals = await query.dailyTotals([visa], '2026-01-05');

      return balanceAt(visa.openingBalance, totals.get(visa.id) ?? [], '2026-01-05');
    };

    expect(await balance()).toBe(-100n);
    await spend(visa.id, '2026-01-06', -50n);
    expect(await balance()).toBe(-100n);
    await spend(visa.id, '2026-01-05', -20n);
    expect(await balance()).toBe(-120n);
  });
});
