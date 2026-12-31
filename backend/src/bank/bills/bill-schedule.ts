import type { WithPayingAccount } from '../account-types/schedule-fields.js';
import type { AccountRef } from '../accounts/account-refs.js';
import type { Account } from '../entities/account.entity.js';
import type { CreditCardDetails } from '../entities/credit-card-details.entity.js';
import type { DebtDetails } from '../entities/debt-details.entity.js';
import type { ProviderBill } from '../entities/provider-bill.entity.js';
import type { BillSchedule } from '../occurrence-generator.js';
import { providerBillSchedule } from '../provider-bills/provider-bill.schedule.js';

/** The account types that are recurring bill sources. */
export const DEBT_TYPE = 'debt';
export const PROVIDER_TYPE = 'provider_expense';
export const CARD_TYPE = 'credit_card';
export const BILL_SOURCE_TYPES = [DEBT_TYPE, PROVIDER_TYPE, CARD_TYPE];

/**
 * The `kind` of an occurrence: a debt instalment, a recurring provider bill's
 * occurrence, a one-off provider bill, or a credit-card statement.
 */
export type OccurrenceKind = 'debt' | 'provider_bill' | 'bill' | 'credit_card';

/** A debt or credit-card account, or one recurring provider bill, with what the occurrences need. */
export interface BillSource {
  account: Account;
  kind: 'debt' | 'provider_bill' | 'credit_card';
  schedule: BillSchedule;
  /** The card's closing day; `null` for the other kinds and for a card without a cycle. */
  closingDay: number | null;
  /**
   * The debt's `instalmentAmount` / the bill's `expectedAmount`, minor units; `null` when unset.
   * Always `null` on a card source: a card's amount is set per statement.
   */
  expected: bigint | null;
  defaultPayingAccount: AccountRef | null;
  /** The recurring provider bill this source stands for; `null` for debts. */
  bill: ProviderBill | null;
}

type SourceDetails = (Partial<DebtDetails> & WithPayingAccount) | undefined;

/**
 * @param {Account} account - A debt account (providers are sourced per recurring bill,
 *   see {@link billSourceOfProviderBill}).
 * @param {unknown} details - Its loaded details row (with `payingAccount`), if any.
 * @returns {BillSource} The account's schedule, instalment amount and default paying account.
 */
export function billSourceOf(account: Account, details: unknown): BillSource {
  const row = details as SourceDetails;

  return {
    account,
    kind: 'debt',
    schedule: {
      frequency: row?.instalmentFrequency ?? 'monthly',
      dueDay: row?.dueDay ?? null,
      dueMonth: row?.dueMonth ?? null,
      billsFrom: row?.billsFrom ?? null,
      showInCalendar: row?.showInCalendar ?? true,
      archived: account.archivedAt !== null,
    },
    closingDay: null,
    expected: row?.instalmentAmount ?? null,
    defaultPayingAccount: row?.payingAccount ?? null,
    bill: null,
  };
}

/**
 * @param {Account} account - A credit-card account.
 * @param {unknown} details - Its loaded details row (with `payingAccount`), if any.
 * @returns {BillSource} The card's monthly due schedule, closing day and default paying account.
 */
export function cardSourceOf(account: Account, details: unknown): BillSource {
  const row = details as (Partial<CreditCardDetails> & WithPayingAccount) | undefined;

  return {
    account,
    kind: 'credit_card',
    schedule: {
      frequency: 'monthly',
      dueDay: row?.dueDay ?? null,
      dueMonth: null,
      billsFrom: row?.billsFrom ?? null,
      showInCalendar: row?.showInCalendar ?? true,
      archived: account.archivedAt !== null,
    },
    closingDay: row?.closingDay ?? null,
    expected: null,
    defaultPayingAccount: row?.payingAccount ?? null,
    bill: null,
  };
}

/**
 * @param {ProviderBill} bill - A recurring provider bill.
 * @param {Account} provider - Its provider-expense account.
 * @param {AccountRef | null} defaultPayingRef - The bill's paying account ref, if any.
 * @returns {BillSource} The bill's source: its own schedule, expected amount and paying account.
 */
export function billSourceOfProviderBill(bill: ProviderBill, provider: Account, defaultPayingRef: AccountRef | null): BillSource {
  const schedule = providerBillSchedule(bill, provider);

  if (schedule === null) {
    throw new Error('A one-off provider bill has no schedule');
  }

  return { account: provider, kind: 'provider_bill', schedule, closingDay: null, expected: bill.expectedAmount, defaultPayingAccount: defaultPayingRef, bill };
}
