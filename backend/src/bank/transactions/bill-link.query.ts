import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { EntityManager, Repository } from 'typeorm';
import { linksOf, REFERENCE_COLUMNS, type BillLinkResponse, type BillLinkRow } from './bill-link.js';
import { ownerSqlWhere, type OwnerScope } from '../../core/owner/owner-context.js';
import { BillPayment } from '../entities/bill-payment.entity.js';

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
