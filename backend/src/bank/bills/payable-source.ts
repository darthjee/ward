import type { BillPaymentWriter } from './bill-payment.writer.js';
import type { BillSource } from './bill-schedule.js';
import type { CardStatementBalancesQuery } from './card-statement-balances.query.js';
import { ownerNotFound } from '../../core/validation/parse-id.js';
import { amountOwed, balanceAt, cardStatementOn } from '../card-cycle.js';
import { isIsoDate, todayUtc } from '../ledger-date.js';
import { isNominalOccurrence } from '../occurrence-generator.js';

/** The reads a card statement's payability needs. */
export interface PayableReads {
  writer: Pick<BillPaymentWriter, 'find'>;
  balances: CardStatementBalancesQuery;
}

/**
 * The source to pay or skip on `dueDate`. A debt needs a nominal occurrence of
 * its active schedule; a card is priced as of the statement's closing date,
 * **before** anything is written (so the answer is not altered by the new
 * payment).
 * @param {BillSource} source - The resolved debt or card source.
 * @param {string} dueDate - The raw nominal due date.
 * @param {PayableReads} reads - The payment lookup and the card ledger read.
 * @returns {Promise<BillSource>} The source, a card one carrying the statement's expected amount.
 * @throws {NotFoundException} 404 when the date is not a payable occurrence.
 */
export async function payableSource(source: BillSource, dueDate: string, reads: PayableReads): Promise<BillSource> {
  if (isIsoDate(dueDate)) {
    if (source.kind === 'credit_card') {
      return payableStatement(source, dueDate, reads);
    }

    if (isNominalOccurrence(source.schedule, dueDate)) {
      return source;
    }
  }

  throw ownerNotFound();
}

/**
 * A statement is payable once closed, while it owes something or already has a
 * payment row (so a duplicate answers 409, not 404).
 * @param {BillSource} source - The card source.
 * @param {string} dueDate - A valid `YYYY-MM-DD` date.
 * @param {PayableReads} reads - The payment lookup and the card ledger read.
 * @returns {Promise<BillSource>} The source with the statement's expected amount.
 * @throws {NotFoundException} The uniform 404.
 */
async function payableStatement(source: BillSource, dueDate: string, reads: PayableReads): Promise<BillSource> {
  const today = todayUtc(new Date());
  const statement = cardStatementOn(source.schedule, source.closingDay, dueDate, today);

  if (statement === null || statement.closing >= today) {
    throw ownerNotFound();
  }

  const { account } = source;
  const totals = await reads.balances.dailyTotals([account], statement.closing);
  const expected = amountOwed(balanceAt(account.openingBalance, totals.get(account.id) ?? [], statement.closing));
  const key = { sourceAccountId: account.id, billId: null, providerBillId: null, nominal: dueDate };

  if (expected === null && !await reads.writer.find(key)) {
    throw ownerNotFound();
  }

  return { ...source, expected };
}
