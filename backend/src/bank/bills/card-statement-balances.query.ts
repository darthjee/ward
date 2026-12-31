import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import type { DailyTotal } from '../card-cycle.js';
import { Account } from '../entities/account.entity.js';
import { Transaction } from '../entities/transaction.entity.js';

/**
 * The ledger read behind card statement amounts. Callers have already scoped
 * the card accounts to their owner.
 */
@Injectable()
export class CardStatementBalancesQuery {
  private readonly transactionRepository: Repository<Transaction>;

  /**
   * @param {Repository<Transaction>} transactionRepository - The transaction repository.
   */
  constructor(@InjectRepository(Transaction) transactionRepository: Repository<Transaction>) {
    this.transactionRepository = transactionRepository;
  }

  /**
   * Sums the anchored ledger (dated on or after each account's `opening_date`,
   * through `maxClosing`) per account and date with **one** grouped query,
   * never one query per card or statement.
   * @param {Account[]} cards - The (owner-scoped) card accounts.
   * @param {string} maxClosing - The latest closing date needed (`YYYY-MM-DD`).
   * @returns {Promise<Map<number, DailyTotal[]>>} The daily totals by account id;
   *   an account without rows has no entry.
   */
  async dailyTotals(cards: Account[], maxClosing: string): Promise<Map<number, DailyTotal[]>> {
    const totals = new Map<number, DailyTotal[]>();

    if (cards.length === 0) {
      return totals;
    }

    const rows: Array<{ accountId: number | string; date: string; total: string | null }> = await this.transactionRepository
      .createQueryBuilder('t')
      .innerJoin(Account, 'a', 'a.id = t.account_id')
      .select('t.account_id', 'accountId')
      .addSelect("DATE_FORMAT(t.date, '%Y-%m-%d')", 'date')
      .addSelect('SUM(t.amount)', 'total')
      .where('t.account_id IN (:...ids)', { ids: cards.map(({ id }) => id) })
      .andWhere('t.date >= a.opening_date')
      .andWhere('t.date <= :maxClosing', { maxClosing })
      .groupBy('t.account_id')
      .addGroupBy('t.date')
      .getRawMany();

    for (const row of rows) {
      const id = Number(row.accountId);
      let daily = totals.get(id);

      if (!daily) {
        daily = [];
        totals.set(id, daily);
      }

      daily.push({ date: row.date, total: BigInt(row.total ?? 0) });
    }

    return totals;
  }
}
