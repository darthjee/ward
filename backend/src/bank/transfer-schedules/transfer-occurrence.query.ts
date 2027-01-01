import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import type { PairSourceAccount } from './transfer-occurrence-response.js';
import { ownerSqlWhere, type OwnerScope } from '../../core/owner/owner-context.js';
import { TransferOccurrence } from '../entities/transfer-occurrence.entity.js';

interface RawSourceRow {
  transfer_id: number | string;
  id: number | string;
  type: string;
}

/**
 * The reads of a schedule's occurrence history, in their own fakeable class: unit and e2e specs
 * fake it, the MySQL integration spec covers the real SQL.
 */
@Injectable()
export class TransferOccurrenceQuery {
  private readonly occurrences: Repository<TransferOccurrence>;

  /**
   * @param {Repository<TransferOccurrence>} occurrences - The occurrence repository.
   */
  constructor(@InjectRepository(TransferOccurrence) occurrences: Repository<TransferOccurrence>) {
    this.occurrences = occurrences;
  }

  /**
   * @param {number} scheduleId - A schedule already scoped to its owner.
   * @param {number} page - The page, from 1.
   * @param {number} perPage - Rows per page.
   * @returns {Promise<[TransferOccurrence[], number]>} The page, newest nominal date first, and the total.
   */
  async page(scheduleId: number, page: number, perPage: number): Promise<[TransferOccurrence[], number]> {
    return this.occurrences.findAndCount({
      where: { scheduleId },
      order: { nominalDate: 'DESC' },
      skip: (page - 1) * perPage,
      take: perPage,
    });
  }

  /**
   * Reads, in one query, the account of each pair's source (negative) transaction.
   * @param {OwnerScope} owner - The data owner scope: only its accounts are read.
   * @param {number[]} transferIds - The pairs.
   * @returns {Promise<Map<number, PairSourceAccount>>} The source account by transfer id.
   */
  async sourceAccounts(owner: OwnerScope, transferIds: number[]): Promise<Map<number, PairSourceAccount>> {
    if (transferIds.length === 0) {
      return new Map();
    }

    const ownerFilter = ownerSqlWhere(owner, 'a');
    const rows: RawSourceRow[] = await this.occurrences.query(
      `SELECT t.transfer_id, a.id, a.type
         FROM bank_transactions t
         JOIN bank_accounts a ON a.id = t.account_id
        WHERE t.transfer_id IN (${transferIds.map(() => '?').join(', ')}) AND t.amount < 0 AND ${ownerFilter.sql}`,
      [...transferIds, ...ownerFilter.params],
    );

    return new Map(rows.map((row) => [Number(row.transfer_id), { id: Number(row.id), type: row.type }]));
  }
}
