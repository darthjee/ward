import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { DateTotals } from './history-series.js';
import { Transaction } from '../entities/transaction.entity.js';

// Both statements filter by `account_id` first, so they use the `(account_id, date, id)` index.
// A `NULL` classification matches no `IN` list, so it is not a cash flow. `DATE_FORMAT` keeps the
// `DATE` a plain string, never a timezone-shifted `Date`.
const DATE_TOTALS_SQL = `SELECT DATE_FORMAT(t.date, '%Y-%m-%d') AS date, SUM(t.amount) AS total,
       SUM(IF(t.classification IN ('application', 'withdrawal'), t.amount, 0)) AS external_flow
  FROM bank_transactions t
 WHERE t.account_id = ? AND t.date >= ? AND t.date <= ?
 GROUP BY t.date
 ORDER BY t.date`;

const LATEST_DATE_SQL = `SELECT DATE_FORMAT(MAX(date), '%Y-%m-%d') AS latest
  FROM bank_transactions WHERE account_id = ?`;

interface RawDateTotals {
  date: string;
  total: string | number;
  external_flow: string | number;
}

/**
 * The investment history's raw SQL, kept in its own fakeable class: e2e specs fake it, the MySQL
 * integration spec covers the real SQL. Callers have already scoped the account to its owner.
 * Sums never go through a float: mysql2 returns `DECIMAL` as strings, turned into `bigint`.
 */
@Injectable()
export class HistoryQuery {
  private readonly transactionRepository: Repository<Transaction>;

  /**
   * @param {Repository<Transaction>} transactionRepository - The transaction repository.
   */
  constructor(@InjectRepository(Transaction) transactionRepository: Repository<Transaction>) {
    this.transactionRepository = transactionRepository;
  }

  /**
   * @param {number} accountId - The account id.
   * @param {string} from - First day included, `YYYY-MM-DD`.
   * @param {string} to - Last day included, `YYYY-MM-DD`.
   * @returns {Promise<DateTotals[]>} One entry per date with rows, ascending.
   */
  async dateTotals(accountId: number, from: string, to: string): Promise<DateTotals[]> {
    const rows: RawDateTotals[] = await this.transactionRepository.query(DATE_TOTALS_SQL, [accountId, from, to]);

    return rows.map((row) => ({ date: row.date, total: BigInt(row.total), externalFlow: BigInt(row.external_flow) }));
  }

  /**
   * @param {number} accountId - The account id.
   * @returns {Promise<string | null>} The date of the latest transaction, or `null` without any.
   */
  async latestDate(accountId: number): Promise<string | null> {
    const [row]: Array<{ latest: string | null }> = await this.transactionRepository.query(LATEST_DATE_SQL, [accountId]);

    return row?.latest ?? null;
  }
}
