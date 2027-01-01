import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { paymentGeneratedExistsSql } from './payment-generated.query.js';
import type { TransactionClassification } from './transaction-classification.js';
import type { OwnerScope } from '../../core/owner/owner-context.js';
import type { Account } from '../entities/account.entity.js';
import type { CategoryKind } from '../entities/category.entity.js';
import { Transaction } from '../entities/transaction.entity.js';
import { reconciliationStatus, type ReconciliationStatus } from '../reconciliations/reconciliation-balance.js';

/** The statement a ledger row is ticked on (or cleared by). */
export interface LedgerRowReconciliation {
  id: number;
  status: ReconciliationStatus;
  /** `YYYY-MM-DD`. */
  statementDate: string;
}

/**
 * The optional ledger filter; every present field must match (AND).
 */
export interface LedgerFilter {
  /** First day included, `YYYY-MM-DD`. */
  dateFrom?: string;
  /** Last day included, `YYYY-MM-DD`. */
  dateTo?: string;
  /** Literal, case-insensitive text looked up in `description`, `notes` and `counterparty`. */
  q?: string;
}

/**
 * One ledger row with its running balance, in minor units.
 */
export interface LedgerRow {
  id: number;
  date: string;
  amount: bigint;
  description: string;
  notes: string | null;
  counterparty: string | null;
  /** The row's category, or `null` when it has none. */
  categoryId: number | null;
  /** The kind of that category; only used to decide whether the hand-off mark is shown. */
  categoryKind: CategoryKind | null;
  /** The stored classification; the serializer decides whether it is shown. */
  classification: TransactionClassification | null;
  /** The hand-off mark; the serializer decides whether it is shown. */
  sentToAccountantAt: Date | null;
  /** Whether one of the owner's bill payments references the transaction. */
  paymentGenerated: boolean;
  /** The statement the row is ticked on, or `null` when it is on none. */
  reconciliation: LedgerRowReconciliation | null;
  /** The transfer the row is one side of; resolved to its counterpart outside this query, never shown raw. */
  transferId: number | null;
  balance: bigint;
}

interface RawLedgerRow {
  id: number | string;
  date: string;
  amount: string | number;
  description: string;
  notes: string | null;
  counterparty: string | null;
  category_id: number | string | null;
  category_kind: CategoryKind | null;
  classification: TransactionClassification | null;
  sent_to_accountant_at: Date | string | null;
  payment_generated: number | string;
  reconciliation_id: number | string | null;
  reconciliation_reconciled_at: Date | string | null;
  reconciliation_statement_date: string | null;
  transfer_id: number | string | null;
  cumulative: string | number;
  before_anchor: string | number;
}

// The running balance is a window function over the account's whole ledger,
// computed before the LIMIT (so it is right on every page); the newest-first
// order and the page window are applied outside. `before_anchor` is the sum of
// the transactions dated before the opening anchor (same on every row).
// `payment_generated` is a correlated, owner-scoped `EXISTS` per row (no extra
// query per row); its owner placeholders come first in the params.
// The reconciliation `LEFT JOIN` sits outside the window subquery, so it only touches the (at most
// 50) rows of the page, and is scoped to the row's own account (`r.account_id = ledger.account_id`).
// The category `LEFT JOIN` sits outside the window subquery too, by primary key.
// `DATE_FORMAT` keeps the `DATE` a plain string, never a timezone-shifted `Date`.
// The filter goes in the outer `WHERE`, never inside the window subquery, so hidden rows still
// count in `cumulative` and `before_anchor`.
function ledgerPageSql(paymentGeneratedSql: string, filterSql: string): string {
  return `SELECT ledger.id, ledger.date, ledger.amount, ledger.description, ledger.notes, ledger.counterparty,
         ledger.category_id, c.kind AS category_kind, ledger.classification, ledger.sent_to_accountant_at,
         ledger.payment_generated, ledger.transfer_id, ledger.cumulative, ledger.before_anchor,
         r.id AS reconciliation_id, r.reconciled_at AS reconciliation_reconciled_at,
         DATE_FORMAT(r.statement_date, '%Y-%m-%d') AS reconciliation_statement_date
  FROM (
    SELECT t.id, DATE_FORMAT(t.date, '%Y-%m-%d') AS date, t.date AS sort_date, t.amount, t.description, t.notes,
           t.counterparty, t.category_id, t.classification, t.sent_to_accountant_at, t.reconciliation_id, t.account_id, t.transfer_id,
           ${paymentGeneratedSql} AS payment_generated,
           SUM(t.amount) OVER (ORDER BY t.date, t.id ROWS UNBOUNDED PRECEDING) AS cumulative,
           SUM(IF(t.date < ?, t.amount, 0)) OVER () AS before_anchor
      FROM bank_transactions t
     WHERE t.account_id = ?
  ) ledger
  LEFT JOIN bank_reconciliations r ON r.id = ledger.reconciliation_id AND r.account_id = ledger.account_id
  LEFT JOIN bank_categories c ON c.id = ledger.category_id${filterSql}
 ORDER BY ledger.sort_date DESC, ledger.id DESC
 LIMIT ? OFFSET ?`;
}

const BEFORE_ANCHOR_SQL = `SELECT COALESCE(SUM(amount), 0) AS total
  FROM bank_transactions WHERE account_id = ? AND date < ?`;

const LAST_RECONCILED_SQL = `SELECT DATE_FORMAT(MAX(statement_date), '%Y-%m-%d') AS last
  FROM bank_reconciliations WHERE account_id = ? AND reconciled_at IS NOT NULL`;

const COUNT_SQL = 'SELECT COUNT(*) AS total FROM bank_transactions WHERE account_id = ?';

const SEARCHED_COLUMNS = ['description', 'notes', 'counterparty'];

// The filter as parameterized SQL, shared by the count and the page queries; only the column names
// differ. Each condition is empty / absent when its field is, so no filter leaves the SQL untouched.
// `LOCATE` matches literally, so `%` and `_` in the text are not wildcards.
function filterPredicates(filter: LedgerFilter, dateColumn: string, prefix: string) {
  const conditions: string[] = [];
  const params: string[] = [];

  if (filter.dateFrom) {
    conditions.push(`${dateColumn} >= ?`);
    params.push(filter.dateFrom);
  }

  if (filter.dateTo) {
    conditions.push(`${dateColumn} <= ?`);
    params.push(filter.dateTo);
  }

  if (filter.q) {
    const matches = SEARCHED_COLUMNS.map((column) => `LOCATE(LOWER(?), LOWER(${prefix}${column})) > 0`);
    conditions.push(`(${matches.join(' OR ')})`);
    params.push(...SEARCHED_COLUMNS.map(() => filter.q as string));
  }

  return { conditions, params };
}

/**
 * @param {RawLedgerRow} row - A raw ledger row.
 * @returns {LedgerRowReconciliation | null} The joined statement, or `null` when the row is on none.
 */
function toReconciliation(row: RawLedgerRow): LedgerRowReconciliation | null {
  if (row.reconciliation_id === null || row.reconciliation_id === undefined) {
    return null;
  }

  return {
    id: Number(row.reconciliation_id),
    status: reconciliationStatus(row.reconciliation_reconciled_at === null ? null : new Date(row.reconciliation_reconciled_at as Date | string)),
    statementDate: row.reconciliation_statement_date as string,
  };
}

/**
 * The ledger's raw SQL (window functions), kept in its own fakeable class:
 * unit specs fake it, the MySQL integration spec covers the real SQL. Callers
 * have already scoped the account to its owner. Amounts never go through a
 * float: mysql2 returns `BIGINT` / `DECIMAL` as strings, turned into `bigint`.
 *
 * - opening (effective) = `opening_balance` − SUM(transactions before `opening_date`);
 * - running balance of a row = opening (effective) + SUM(amount) up to the row
 *   (ordered by `date, id`);
 * - so a transaction dated on `opening_date` counts after the anchor.
 */
@Injectable()
export class LedgerQuery {
  private readonly transactionRepository: Repository<Transaction>;

  /**
   * @param {Repository<Transaction>} transactionRepository - The transaction repository.
   */
  constructor(@InjectRepository(Transaction) transactionRepository: Repository<Transaction>) {
    this.transactionRepository = transactionRepository;
  }

  /**
   * @param {number} accountId - The account id.
   * @param {LedgerFilter} [filter] - The date / text filter (default: none).
   * @returns {Promise<number>} The number of transactions of the account matching the filter.
   */
  async count(accountId: number, filter: LedgerFilter = {}): Promise<number> {
    const { conditions, params } = filterPredicates(filter, 'date', '');
    const sql = [COUNT_SQL, ...conditions].join(' AND ');
    const [row]: Array<{ total: string | number }> = await this.transactionRepository.query(sql, [accountId, ...params]);

    return Number(row.total);
  }

  /**
   * Reads one page of the ledger, newest first (within a day, newest id
   * first), each row with its running balance (over the whole ledger, filtered or
   * not) and its payment-generated flag.
   * @param {OwnerScope} owner - The data owner scope (for the payment-generated flag).
   * @param {Account} account - The account.
   * @param {number} page - The 1-based page.
   * @param {number} perPage - Rows per page.
   * @param {LedgerFilter} [filter] - The date / text filter (default: none).
   * @returns {Promise<LedgerRow[]>} The page's rows (empty past the last page).
   */
  async page(
    owner: OwnerScope,
    account: Account,
    page: number,
    perPage: number,
    filter: LedgerFilter = {},
  ): Promise<LedgerRow[]> {
    const { conditions, params } = filterPredicates(filter, 'ledger.sort_date', 'ledger.');
    const where = conditions.length ? `\n WHERE ${conditions.join(' AND ')}` : '';
    const paymentGenerated = paymentGeneratedExistsSql(owner, 't.id');
    const rows: RawLedgerRow[] = await this.transactionRepository.query(ledgerPageSql(paymentGenerated.sql, where), [
      ...paymentGenerated.params,
      account.openingDate,
      account.id,
      ...params,
      perPage,
      (page - 1) * perPage,
    ]);

    return rows.map((row) => ({
      id: Number(row.id),
      date: row.date,
      amount: BigInt(row.amount),
      description: row.description,
      notes: row.notes,
      counterparty: row.counterparty,
      categoryId: row.category_id === null ? null : Number(row.category_id),
      categoryKind: row.category_kind,
      classification: row.classification,
      sentToAccountantAt: row.sent_to_accountant_at === null ? null : new Date(row.sent_to_accountant_at),
      paymentGenerated: Number(row.payment_generated) === 1,
      reconciliation: toReconciliation(row),
      transferId: row.transfer_id === null ? null : Number(row.transfer_id),
      balance: account.openingBalance - BigInt(row.before_anchor) + BigInt(row.cumulative),
    }));
  }

  /**
   * @param {number} accountId - The account id.
   * @returns {Promise<string | null>} The statement date (`YYYY-MM-DD`) of the account's latest
   *   finished reconciliation, or `null` when it has none.
   */
  async lastReconciledDate(accountId: number): Promise<string | null> {
    const [row]: Array<{ last: string | null }> = await this.transactionRepository.query(LAST_RECONCILED_SQL, [accountId]);

    return row?.last ?? null;
  }

  /**
   * @param {Account} account - The account.
   * @returns {Promise<bigint>} The virtual opening row's amount (and balance):
   *   `opening_balance` − SUM(transactions dated before `opening_date`).
   */
  async openingEffective(account: Account): Promise<bigint> {
    const [row]: Array<{ total: string | number }> = await this.transactionRepository.query(BEFORE_ANCHOR_SQL, [
      account.id,
      account.openingDate,
    ]);

    return account.openingBalance - BigInt(row.total);
  }
}
