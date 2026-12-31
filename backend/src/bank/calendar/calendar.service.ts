import { BadRequestException, Injectable } from '@nestjs/common';
import { Between, LessThan, type FindOperator } from 'typeorm';
import { calendarTotals, overdueTotals, type CalendarTotal, type OverdueTotal } from './calendar-totals.js';
import { CalendarQuery } from './calendar.query.js';
import { derivedOccurrences, isPayable, type DerivedOccurrence } from './derived-occurrences.js';
import { todayUtc } from '../ledger-date.js';
import { assertCalendarRange, type CalendarQueryDto } from './dto/calendar-query.dto.js';
import { ErrorCodes } from '../../core/http/error-codes.js';
import type { OwnerContext } from '../../core/owner/owner-context.js';
import { CardStatementBalancesQuery } from '../bills/card-statement-balances.query.js';
import type { Account } from '../entities/account.entity.js';
import type { BillPayment } from '../entities/bill-payment.entity.js';
import type { ProviderBill } from '../entities/provider-bill.entity.js';
import { addDays } from '../occurrence-generator.js';
import {
  billInput,
  buildOccurrence,
  compareOccurrences,
  derivedInput,
  type OccurrenceResponse,
  type OccurrenceView,
} from '../occurrence-response.js';

/** The envelope of `GET <base>/calendar.json`. */
export interface CalendarResponse {
  occurrences: OccurrenceResponse[];
  totals: CalendarTotal[];
}

/** The envelope of `GET <base>/calendar/overdue.json`. */
export interface OverdueResponse {
  occurrences: OccurrenceResponse[];
  totals: OverdueTotal[];
}

// A nominal date can shift this many days forward into a range.
const MAX_SHIFT_DAYS = 2;

/** Most occurrences one Calendar / overdue read answers. */
export const MAX_OCCURRENCES = 1000;

/** How far back the overdue read generates occurrences, in days. */
export const OVERDUE_WINDOW_DAYS = 366;

/** What one Calendar read combines. */
interface CalendarParts {
  derived: DerivedOccurrence[];
  bills: ProviderBill[];
  providers: Map<number, Account>;
  /** The derived payments' nominal `due_date` filter. */
  paymentDates: FindOperator<string>;
  today: string;
}

/**
 * The Calendar (lazy `BankModule`): derived occurrences of the owner's debt /
 * provider-expense schedules and credit-card statements plus their one-off
 * bills, computed in memory per request (nothing is generated ahead of time, nothing is written). Payments
 * that no longer match a nominal occurrence (off-schedule) are not shown.
 */
@Injectable()
export class CalendarService {
  private readonly query: CalendarQuery;

  private readonly balances: CardStatementBalancesQuery;

  /**
   * @param {CalendarQuery} query - The Calendar reads.
   * @param {CardStatementBalancesQuery} balances - Prices the card statements.
   */
  constructor(query: CalendarQuery, balances: CardStatementBalancesQuery) {
    this.query = query;
    this.balances = balances;
  }

  /**
   * Every occurrence whose effective date is in the range, sorted by
   * effective date, then kind, source account id and bill id.
   * @param {OwnerContext} owner - The resolved owner.
   * @param {CalendarQueryDto} range - The validated `from` / `to`.
   * @returns {Promise<CalendarResponse>} `{ occurrences, totals }`.
   * @throws {BadRequestException} 400 when `from > to` or the range exceeds 366 days.
   */
  async calendar(owner: OwnerContext, range: CalendarQueryDto): Promise<CalendarResponse> {
    const { from, to } = range;
    assertCalendarRange(from, to);

    const today = todayUtc(new Date());
    const { scheduled, providers } = await this.query.sources(owner);
    const derived = await derivedOccurrences(scheduled, { from, to, today }, this.balances);
    const bills = await this.query.bills([...providers.keys()], Between(from, to));

    // Checked before the payments are read on what is certainly shown, and again
    // on the result (a paid card statement owing nothing only shows up then).
    assertWithinCap(derived.filter(({ source }) => isPayable(source)).length + bills.length);

    const views = await this.#assemble({
      derived,
      bills,
      providers,
      paymentDates: Between(addDays(from, -MAX_SHIFT_DAYS), to),
      today,
    });

    assertWithinCap(views.length);

    return { occurrences: views.map(({ response }) => response), totals: calendarTotals(views) };
  }

  /**
   * Every overdue occurrence (open, effective date before today), oldest first.
   * @param {OwnerContext} owner - The resolved owner.
   * @returns {Promise<OverdueResponse>} `{ occurrences, totals }`.
   */
  async overdue(owner: OwnerContext): Promise<OverdueResponse> {
    const today = todayUtc(new Date());
    const { scheduled, providers } = await this.query.sources(owner);
    const windowStart = addDays(today, -OVERDUE_WINDOW_DAYS);
    const derived = await derivedOccurrences(scheduled, { from: windowStart, to: addDays(today, -1), today }, this.balances);
    const bills = await this.query.bills([...providers.keys()], Between(windowStart, addDays(today, -1)));
    const views = (await this.#assemble({ derived, bills, providers, paymentDates: LessThan(today), today }))
      .filter(({ response }) => response.status === 'overdue')
      .slice(0, MAX_OCCURRENCES);

    return { occurrences: views.map(({ response }) => response), totals: overdueTotals(views) };
  }

  async #assemble(parts: CalendarParts): Promise<OccurrenceView[]> {
    const sources = parts.derived.map(({ source }) => source);
    const sourceIds = [...new Set(sources.filter(({ bill }) => bill === null).map(({ account }) => account.id))];
    const recurringIds = [...new Set(sources.flatMap(({ bill }) => bill === null ? [] : [bill.id]))];
    const payments = await this.query.payments(sourceIds, recurringIds, parts.bills.map(({ id }) => id), parts.paymentDates);
    const refs = await this.query.refs([
      ...payments.map(({ payingAccountId }) => payingAccountId),
      ...parts.bills.map(({ payingAccountId }) => payingAccountId),
    ]);
    const derivedPayments = new Map<string, BillPayment>();
    const billPayments = new Map<number, BillPayment>();

    for (const payment of payments) {
      if (payment.billId === null) {
        derivedPayments.set(`${payment.providerBillId ?? `a${payment.sourceAccountId}`}:${payment.dueDate}`, payment);
      } else {
        billPayments.set(payment.billId, payment);
      }
    }

    const derivedInputs = parts.derived.flatMap(({ source, occurrence }) => {
      const payment = derivedPayments.get(`${source.bill?.id ?? `a${source.account.id}`}:${occurrence.nominal}`);

      return payment || isPayable(source) ? [derivedInput(source, occurrence, payment)] : [];
    });
    const inputs = [
      ...derivedInputs,
      ...parts.bills.map((bill) =>
        billInput(bill, parts.providers.get(bill.providerAccountId) as Account, billPayments.get(bill.id), refs)),
    ];

    return inputs.map((input) => buildOccurrence(input, refs, parts.today)).sort(compareOccurrences);
  }
}

/**
 * @param {number} count - The occurrences of a range.
 * @returns {void}
 * @throws {BadRequestException} 400 over {@link MAX_OCCURRENCES}.
 */
function assertWithinCap(count: number): void {
  if (count > MAX_OCCURRENCES) {
    throw new BadRequestException({
      code: ErrorCodes.VALIDATION_FAILED,
      message: `the range must not hold more than ${MAX_OCCURRENCES} occurrences`,
    });
  }
}
