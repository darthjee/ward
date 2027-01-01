import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { EntityManager, Repository } from 'typeorm';
import type { TransferResponse } from './transfer-response.js';
import { ownerSqlWhere, type OwnerScope } from '../../core/owner/owner-context.js';
import { Transaction } from '../entities/transaction.entity.js';

/** A transaction whose counterpart is wanted. */
export interface TransferRowRef {
  id: number;
  transferId: number | null;
}

/** One transaction of a transfer, with the fields of its account a counterpart exposes. */
export interface TransferLegRow {
  id: number;
  transferId: number;
  accountId: number;
  accountName: string;
  accountType: string;
  accountArchived: boolean;
  cleared: boolean;
  /** The transfer schedule that generated the pair, if any. */
  scheduleId: number | null;
}

interface RawLegRow {
  id: number | string;
  transfer_id: number | string;
  account_id: number | string;
  name: string;
  type: string;
  archived_at: Date | string | null;
  reconciled_at: Date | string | null;
  schedule_id: number | string | null;
}

/**
 * @param {TransferRowRef[]} rows - The rows to resolve.
 * @returns {number[]} Their distinct non-null transfer ids.
 */
export function transferIdsOf(rows: TransferRowRef[]): number[] {
  return [...new Set(rows.map((row) => row.transferId).filter((id): id is number => id !== null && id !== undefined))];
}

/**
 * Pairs each row with the other leg of its transfer.
 * @param {TransferRowRef[]} rows - The rows to resolve.
 * @param {TransferLegRow[]} legs - The legs of their transfers.
 * @returns {Map<number, TransferResponse | null>} By transaction id: `null` for an unlinked row and
 *   for an orphan leg (no other row carries its transfer id).
 */
export function pairCounterparts(rows: TransferRowRef[], legs: TransferLegRow[]): Map<number, TransferResponse | null> {
  return new Map(rows.map((row) => {
    const other = legs.find((leg) => leg.transferId === row.transferId && leg.id !== row.id);

    return [row.id, other ? counterpartOf(other) : null];
  }));
}

function counterpartOf(leg: TransferLegRow): TransferResponse {
  return {
    id: leg.transferId,
    schedule_id: leg.scheduleId,
    counterpart: {
      transaction_id: leg.id,
      account_id: leg.accountId,
      account_name: leg.accountName,
      account_type: leg.accountType,
      account_archived: leg.accountArchived,
      cleared: leg.cleared,
    },
  };
}

function legOf(row: RawLegRow): TransferLegRow {
  return {
    id: Number(row.id),
    transferId: Number(row.transfer_id),
    accountId: Number(row.account_id),
    accountName: row.name,
    accountType: row.type,
    accountArchived: row.archived_at !== null,
    cleared: row.reconciled_at !== null,
    scheduleId: row.schedule_id === null ? null : Number(row.schedule_id),
  };
}

/**
 * The batched counterpart lookup of linked transactions, in its own fakeable
 * class (raw SQL): unit and e2e specs fake it, the MySQL integration spec
 * covers the real SQL. Deliberately **not** a join of the ledger SQL, whose
 * running-balance window runs over the whole ledger before the `LIMIT`. Only
 * legs on the owner's accounts are read, and no account number, balance or
 * currency is selected.
 */
@Injectable()
export class TransferCounterpartQuery {
  private readonly transactionRepository: Repository<Transaction>;

  /**
   * @param {Repository<Transaction>} transactionRepository - The transaction repository (read-only here).
   */
  constructor(@InjectRepository(Transaction) transactionRepository: Repository<Transaction>) {
    this.transactionRepository = transactionRepository;
  }

  /**
   * Resolves the counterparts of a set of rows with at most **one** query (none
   * when no row is linked).
   * @param {OwnerScope} owner - The data owner scope.
   * @param {TransferRowRef[]} rows - The rows.
   * @param {EntityManager} [manager] - A transactional manager, when inside one.
   * @returns {Promise<Map<number, TransferResponse | null>>} The `transfer` value of each row, by transaction id.
   */
  async counterparts(owner: OwnerScope, rows: TransferRowRef[], manager?: EntityManager): Promise<Map<number, TransferResponse | null>> {
    const ids = transferIdsOf(rows);

    return pairCounterparts(rows, ids.length === 0 ? [] : await this.#legs(owner, ids, manager));
  }

  async #legs(owner: OwnerScope, transferIds: number[], manager?: EntityManager): Promise<TransferLegRow[]> {
    const ownerFilter = ownerSqlWhere(owner, 'a');
    const sql = `SELECT t.id, t.transfer_id, t.account_id, a.name, a.type, a.archived_at, r.reconciled_at, o.schedule_id
        FROM bank_transactions t
        JOIN bank_accounts a ON a.id = t.account_id
        LEFT JOIN bank_reconciliations r ON r.id = t.reconciliation_id AND r.account_id = t.account_id
        LEFT JOIN bank_transfer_occurrences o ON o.transfer_id = t.transfer_id
       WHERE t.transfer_id IN (${transferIds.map(() => '?').join(', ')})
         AND ${ownerFilter.sql}`;
    const executor = manager ?? this.transactionRepository;
    const rows: RawLegRow[] = await executor.query(sql, [...transferIds, ...ownerFilter.params]);

    return rows.map(legOf);
  }
}
