import { REMINDER_KINDS, type ReminderKind } from '../entities/reminder-delivery.entity.js';
import { addDays } from '../occurrence-generator.js';
import type { OccurrenceResponse } from '../occurrence-response.js';

// The largest weekend shift: a nominal date in the window can be effective this much later.
const MAX_SHIFT_DAYS = 2;

/** One occurrence to remind of: its identity and what the mail says about it. */
export interface ReminderOccurrence {
  kind: ReminderKind;
  sourceAccountId: number;
  /** `0` for debts. */
  sourceBillId: number;
  nominalDate: string;
  billName: string;
  providerName: string;
  /** The expected amount as a decimal string, or `null` when not set. */
  amount: string | null;
  currency: string;
}

/**
 * @param {string} today - Today (UTC), `YYYY-MM-DD`.
 * @param {number} leadDays - The preference's lead window.
 * @returns {{ from: string; to: string }} The Calendar (effective date) range covering every
 *   nominal date of the window.
 */
export function reminderRange(today: string, leadDays: number): { from: string; to: string } {
  return { from: today, to: addDays(today, leadDays + MAX_SHIFT_DAYS) };
}

/**
 * @param {string} nominalDate - An occurrence's nominal date.
 * @param {string} today - Today (UTC), `YYYY-MM-DD`.
 * @param {number} leadDays - The preference's lead window.
 * @returns {boolean} `today <= nominalDate <= today + leadDays`.
 */
export function isInWindow(nominalDate: string, today: string, leadDays: number): boolean {
  return nominalDate >= today && nominalDate <= addDays(today, leadDays);
}

/**
 * The occurrences of a personal Calendar read that may be reminded: debts, recurring provider
 * bills and one-off bills that are open and whose **nominal** date is in the window.
 * @param {OccurrenceResponse[]} occurrences - The Calendar's occurrences.
 * @param {string} today - Today (UTC), `YYYY-MM-DD`.
 * @param {number} leadDays - The preference's lead window.
 * @returns {ReminderOccurrence[]} The eligible occurrences, in Calendar order.
 */
export function eligibleOccurrences(occurrences: OccurrenceResponse[], today: string, leadDays: number): ReminderOccurrence[] {
  return occurrences
    .filter(({ kind, status, nominal_date: nominal }) =>
      isReminderKind(kind) && status === 'open' && isInWindow(nominal, today, leadDays))
    .map((occurrence) => ({
      kind: occurrence.kind as ReminderKind,
      sourceAccountId: occurrence.source_account.id,
      sourceBillId: occurrence.source_bill?.id ?? 0,
      nominalDate: occurrence.nominal_date,
      billName: occurrence.source_bill?.description ?? occurrence.source_account.name,
      providerName: occurrence.source_account.name,
      amount: occurrence.expected_amount,
      currency: occurrence.currency,
    }));
}

function isReminderKind(kind: string): boolean {
  return (REMINDER_KINDS as readonly string[]).includes(kind);
}
