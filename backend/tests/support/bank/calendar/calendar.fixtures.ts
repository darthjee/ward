import { billSourceOf, cardSourceOf } from '../../../../src/bank/bills/bill-schedule.js';
import { BillPayment } from '../../../../src/bank/entities/bill-payment.entity.js';
import { ProviderBill } from '../../../../src/bank/entities/provider-bill.entity.js';
import { buildAccount } from '../account.js';

// Fixtures shared by the calendar unit specs (`calendar.occurrences`, `calendar.query`,
// `calendar.service`): a debt and a provider account, the debt's bill source, and builders for
// payment and provider-bill rows.

/** The date every unit spec treats as today. */
export const TODAY = '2026-06-15';

/** A Personal debt account (id 3). */
export const debtAccount = buildAccount({ id: 3, type: 'debt', name: 'Loan' });

/** A Personal provider account (id 4). */
export const providerAccount = buildAccount({ id: 4, type: 'provider_expense', name: 'Fee' });

/** The monthly bill source of {@link debtAccount}: due on the 10th, 500.00, paid from Checking (id 9). */
export const debtSource = billSourceOf(debtAccount, {
  instalmentFrequency: 'monthly',
  dueDay: 10,
  dueMonth: null,
  billsFrom: '2026-01-01',
  showInCalendar: true,
  instalmentAmount: 50000n,
  payingAccount: { id: 9, name: 'Checking' },
});

/** A Personal credit-card account (id 5). */
export const cardAccount = buildAccount({ id: 5, type: 'credit_card', name: 'Card', openingDate: '2026-01-01', openingBalance: 0n });

/** The card source of {@link cardAccount}: closing on the 5th, due on the 15th. */
export const cardSource = cardSourceOf(cardAccount, {
  closingDay: 5,
  dueDay: 15,
  billsFrom: '2026-01-01',
  showInCalendar: true,
  payingAccount: { id: 9, name: 'Checking' },
});

/**
 * @param {Partial<BillPayment>} fields - Fields overriding the defaults.
 * @returns {BillPayment} A paid payment of the debt's 2026-06-10 occurrence, unless overridden.
 */
export const payment = (fields: Partial<BillPayment> = {}): BillPayment => Object.assign(new BillPayment(), {
  id: 1,
  sourceAccountId: 3,
  billId: null,
  providerBillId: null,
  dueDate: '2026-06-10',
  status: 'paid',
  paidOn: '2026-06-10',
  amount: 49000n,
  payingAccountId: 9,
  ...fields,
});

/**
 * @param {Partial<ProviderBill>} fields - Fields overriding the defaults.
 * @returns {ProviderBill} A one-off bill of the provider due on 2026-06-20, unless overridden.
 */
export const bill = (fields: Partial<ProviderBill> = {}): ProviderBill => Object.assign(new ProviderBill(), {
  id: 7,
  providerAccountId: 4,
  payingAccountId: null,
  kind: 'one_off',
  dueDate: '2026-06-20',
  expectedAmount: 1000n,
  description: 'Repair',
  notes: null,
  ...fields,
});
