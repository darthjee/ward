import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { InMemoryBankRepo } from './in-memory-bank-repos.js';
import { Transaction } from '../../../../src/bank/entities/transaction.entity.js';
import type { DateTotals } from '../../../../src/bank/history/history-series.js';

// TypeScript stand-in for the grouped SQL of `HistoryQuery`, swapped in by the history e2e specs
// with `jest.mock(...)`. The real SQL is covered by `history.query.integration-spec.ts`.

const FLOWS: Array<string | null | undefined> = ['application', 'withdrawal'];

@Injectable()
export class HistoryQuery {
  private readonly repo: InMemoryBankRepo<Transaction>;

  constructor(@InjectRepository(Transaction) repo: InMemoryBankRepo<Transaction>) {
    this.repo = repo;
  }

  async dateTotals(accountId: number, from: string, to: string): Promise<DateTotals[]> {
    const totals = new Map<string, DateTotals>();

    for (const { date, amount, classification } of this.#rowsOf(accountId)) {
      if (date < from || date > to) continue;

      const entry = totals.get(date) ?? { date, total: 0n, externalFlow: 0n };
      entry.total += amount;
      entry.externalFlow += FLOWS.includes(classification) ? amount : 0n;
      totals.set(date, entry);
    }

    return [...totals.values()].sort((a, b) => a.date.localeCompare(b.date));
  }

  async latestDate(accountId: number): Promise<string | null> {
    return this.#rowsOf(accountId).map((row) => row.date).sort().at(-1) ?? null;
  }

  #rowsOf(accountId: number): Transaction[] {
    return this.repo.rows.filter((row) => row.accountId === accountId);
  }
}
