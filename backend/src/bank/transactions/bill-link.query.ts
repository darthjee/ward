import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { EntityManager, Repository } from 'typeorm';
import { ownerSqlWhere, type OwnerScope } from '../../core/owner/owner-context.js';
import { BillPayment } from '../entities/bill-payment.entity.js';

/** The bill or debt occurrence whose payment created a transaction. */
export interface BillLinkResponse {
  kind: 'provider_bill' | 'bill' | 'debt';
  /** ProviderBill id, or debt Account id. */
  id: number;
  /** Live bill description or debt account name. */
  description: string;
  /** `YYYY-MM-DD`, the nominal due date. */
  due_date: string;
}

/** A BillPayment row, with its source account and (when it belongs to it) its ProviderBill. */
export interface BillLinkRow {
  payment_transaction_id: number | string | null;
  withdrawal_transaction_id: number | string | null;
  charge_transaction_id: number | string | null;
  provider_bill_id: number | string | null;
  bill_id: number | string | null;
  due_date: string;
  account_id: number | string;
  account_type: string;
  account_name: string;
  joined_bill_id: number | string | null;
  description: string | null;
}

const REFERENCE_COLUMNS = ['payment_transaction_id', 'withdrawal_transaction_id', 'charge_transaction_id'] as const;

/**
 * Resolves the source of one BillPayment row; the first matching line wins.
 * The account type is checked because card statement payments have the same
 * key shape as debt payments.
 * @param {BillLinkRow} row - The joined row.
 * @returns {BillLinkResponse | null} The link, or `null` when the row has no linkable source.
 */
export function resolveBillLink(row: BillLinkRow): BillLinkResponse | null {
  if (row.provider_bill_id !== null) {
    return providerAccountLink('provider_bill', row);
  }

  if (row.bill_id !== null) {
    return providerAccountLink('bill', row);
  }

  if (row.account_type !== 'debt') {
    return null;
  }

  return { kind: 'debt', id: Number(row.account_id), description: row.account_name, due_date: row.due_date };
}

function providerAccountLink(kind: 'provider_bill' | 'bill', row: BillLinkRow): BillLinkResponse | null {
  if (row.account_type !== 'provider_expense' || row.joined_bill_id === null) {
    return null;
  }

  return { kind, id: Number(row.joined_bill_id), description: String(row.description), due_date: row.due_date };
}

/**
 * Pairs each transaction id with the source of the first row referencing it.
 * @param {number[]} transactionIds - The wanted transaction ids.
 * @param {BillLinkRow[]} rows - The referencing rows, ordered by BillPayment id.
 * @returns {Map<number, BillLinkResponse | null>} One entry per wanted id.
 */
export function linksOf(transactionIds: number[], rows: BillLinkRow[]): Map<number, BillLinkResponse | null> {
  return new Map(transactionIds.map((id) => {
    const match = rows.find((row) => REFERENCE_COLUMNS.some((column) => Number(row[column]) === id));

    return [id, match ? resolveBillLink(match) : null];
  }));
}

/**
 * The batched, owner-scoped bill-link lookup of transactions, in its own
 * fakeable class (raw SQL): unit and e2e specs fake it, the MySQL integration
 * spec covers the real SQL. The owner is inherited through the payment's source
 * account, and the ProviderBill join must match that same account, so another
 * account's bill is never exposed. Deliberately **not** a join of the ledger
 * SQL, whose running-balance window runs over the whole ledger.
 */
@Injectable()
export class BillLinkQuery {
  private readonly billPaymentRepository: Repository<BillPayment>;

  /**
   * @param {Repository<BillPayment>} billPaymentRepository - The bill-payment repository (read-only here).
   */
  constructor(@InjectRepository(BillPayment) billPaymentRepository: Repository<BillPayment>) {
    this.billPaymentRepository = billPaymentRepository;
  }

  /**
   * Resolves the bill links of a set of transactions with at most **one** query
   * (none when there are no ids).
   * @param {OwnerScope} owner - The data owner scope.
   * @param {number[]} transactionIds - The transaction ids.
   * @param {EntityManager} [manager] - A transactional manager, when inside one.
   * @returns {Promise<Map<number, BillLinkResponse | null>>} The `bill` value of each id.
   */
  async links(owner: OwnerScope, transactionIds: number[], manager?: EntityManager): Promise<Map<number, BillLinkResponse | null>> {
    if (transactionIds.length === 0) {
      return new Map();
    }

    return linksOf(transactionIds, await this.#rows(owner, transactionIds, manager));
  }

  async #rows(owner: OwnerScope, transactionIds: number[], manager?: EntityManager): Promise<BillLinkRow[]> {
    const ownerFilter = ownerSqlWhere(owner, 'a');
    const placeholders = transactionIds.map(() => '?').join(', ');
    const references = REFERENCE_COLUMNS.map((column) => `p.${column} IN (${placeholders})`).join(' OR ');
    const sql = `SELECT p.payment_transaction_id, p.withdrawal_transaction_id, p.charge_transaction_id,
             p.provider_bill_id, p.bill_id, DATE_FORMAT(p.due_date, '%Y-%m-%d') AS due_date,
             a.id AS account_id, a.type AS account_type, a.name AS account_name,
             b.id AS joined_bill_id, b.description
        FROM bank_bill_payments p
        JOIN bank_accounts a ON a.id = p.source_account_id
        LEFT JOIN bank_provider_bills b ON b.id = COALESCE(p.provider_bill_id, p.bill_id) AND b.provider_account_id = p.source_account_id
       WHERE (${references})
         AND ${ownerFilter.sql}
       ORDER BY p.id`;
    const executor = manager ?? this.billPaymentRepository;

    return executor.query(sql, [...REFERENCE_COLUMNS.flatMap(() => transactionIds), ...ownerFilter.params]);
  }
}
