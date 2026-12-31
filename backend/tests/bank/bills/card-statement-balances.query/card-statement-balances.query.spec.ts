import { describe, expect, it, jest } from '@jest/globals';
import { CardStatementBalancesQuery } from '../../../../src/bank/bills/card-statement-balances.query.js';
import { amountOwed, balanceAt } from '../../../../src/bank/card-cycle.js';
import { buildAccount } from '../../../support/bank/account.js';

function fakeRepository(rows: unknown[]) {
  const builder = {
    innerJoin: jest.fn().mockReturnThis(),
    select: jest.fn().mockReturnThis(),
    addSelect: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    groupBy: jest.fn().mockReturnThis(),
    addGroupBy: jest.fn().mockReturnThis(),
    getRawMany: jest.fn(async () => rows),
  };

  return { builder, repository: { createQueryBuilder: jest.fn(() => builder) } };
}

describe('CardStatementBalancesQuery', () => {
  it('sums every card by date with one grouped query, anchored and bounded', async () => {
    const { builder, repository } = fakeRepository([
      { accountId: 1, date: '2026-01-10', total: '-500' },
      { accountId: '1', date: '2026-01-20', total: null },
      { accountId: 2, date: '2026-01-05', total: '30' },
    ]);
    const query = new CardStatementBalancesQuery(repository as never);
    const cards = [buildAccount({ id: 1 }), buildAccount({ id: 2 }), buildAccount({ id: 3 })];

    const totals = await query.dailyTotals(cards, '2026-01-31');

    expect(repository.createQueryBuilder).toHaveBeenCalledTimes(1);
    expect(builder.where).toHaveBeenCalledWith('t.account_id IN (:...ids)', { ids: [1, 2, 3] });
    expect(builder.andWhere).toHaveBeenCalledWith('t.date >= a.opening_date');
    expect(builder.andWhere).toHaveBeenCalledWith('t.date <= :maxClosing', { maxClosing: '2026-01-31' });
    expect(builder.addGroupBy).toHaveBeenCalledWith('t.date');
    expect(totals).toEqual(new Map([
      [1, [{ date: '2026-01-10', total: -500n }, { date: '2026-01-20', total: 0n }]],
      [2, [{ date: '2026-01-05', total: 30n }]],
    ]));
  });

  it('runs no query for no cards', async () => {
    const { repository } = fakeRepository([]);

    await expect(new CardStatementBalancesQuery(repository as never).dailyTotals([], '2026-01-31')).resolves.toEqual(new Map());
    expect(repository.createQueryBuilder).not.toHaveBeenCalled();
  });
});

describe('statement balances', () => {
  const totals = [
    { date: '2026-02-01', total: 200n },
    { date: '2026-01-10', total: -500n },
  ];

  it('adds the totals through the closing date to the opening balance', () => {
    expect(balanceAt(0n, totals, '2026-01-09')).toBe(0n);
    expect(balanceAt(0n, totals, '2026-01-10')).toBe(-500n);
    expect(balanceAt(100n, totals, '2026-02-01')).toBe(-200n);
  });

  it('owes only a negative balance', () => {
    expect(amountOwed(-500n)).toBe(500n);
    expect(amountOwed(0n)).toBeNull();
    expect(amountOwed(10n)).toBeNull();
  });
});
