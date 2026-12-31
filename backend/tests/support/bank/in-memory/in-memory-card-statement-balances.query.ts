import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { InMemoryBankRepo } from './in-memory-bank-repos.js';
import type { DailyTotal } from '../../../../src/bank/card-cycle.js';
import type { Account } from '../../../../src/bank/entities/account.entity.js';
import { Transaction } from '../../../../src/bank/entities/transaction.entity.js';

// TypeScript stand-in for the grouped SQL of `CardStatementBalancesQuery`, which the in-memory
// repositories cannot run. The bank e2e specs swap it in with `jest.mock(...)` (same class name
// and constructor injection), so the lazy `BankModule` is still wired unmodified. The real SQL is
// covered by an integration spec.

@Injectable()
export class CardStatementBalancesQuery {
  static groupedCalls = 0;
  private readonly repo: InMemoryBankRepo<Transaction>;

  constructor(@InjectRepository(Transaction) repo: InMemoryBankRepo<Transaction>) {
    this.repo = repo;
  }

  async dailyTotals(cards: Account[], maxClosing: string): Promise<Map<number, DailyTotal[]>> {
    const totals = new Map<number, DailyTotal[]>();

    if (cards.length > 0) {
      CardStatementBalancesQuery.groupedCalls++;
    }

    for (const card of cards) {
      const byDate = new Map<string, bigint>();

      for (const row of this.repo.rows) {
        if (row.accountId === card.id && row.date >= card.openingDate && row.date <= maxClosing) {
          byDate.set(row.date, (byDate.get(row.date) ?? 0n) + row.amount);
        }
      }

      if (byDate.size > 0) {
        totals.set(card.id, [...byDate].map(([date, total]) => ({ date, total })));
      }
    }

    return totals;
  }
}
