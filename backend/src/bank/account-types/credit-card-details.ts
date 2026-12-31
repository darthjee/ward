import { BadRequestException } from '@nestjs/common';
import {
  applyBillsFromLifecycle,
  defaultScheduleState,
  SCHEDULE_COPIED_FIELDS,
  scheduleStateOf,
  serializeScheduleFields,
  type ScheduleResponse,
  type ScheduleState,
} from './schedule-fields.js';
import type { AccountRef } from '../accounts/account-refs.js';
import type { CreditCardDetailsDto } from './dto/credit-card-details.dto.js';
import type { CreditCardDetails } from '../entities/credit-card-details.entity.js';

// Pure helpers of the credit card account type: defaults, PATCH merge, paired
// rule and serialization. Days 29-31 are stored as sent: month-end clamping
// belongs to occurrence generation.

/** The card fields of a `bank_credit_card_details` row (no key, no timestamps). */
export type CreditCardState = Pick<CreditCardDetails, 'closingDay' | 'dueDay'> & ScheduleState;

/**
 * The nested `credit_card` response object (snake_case). A type alias (not an
 * interface) so it stays assignable to the handler's `Record<string, unknown>`.
 */
export type CreditCardResponse = {
  closing_day: number | null;
  due_day: number | null;
} & ScheduleResponse;

// Plain-copy fields: body key -> state property.
const COPIED_FIELDS = [
  ['closing_day', 'closingDay'],
  ['due_day', 'dueDay'],
  ...SCHEDULE_COPIED_FIELDS,
] as const;

/**
 * @returns {CreditCardState} The details of a card created without a
 *   `credit_card` object: no cycle, shown in the Calendar.
 */
export function defaultCreditCardState(): CreditCardState {
  return { closingDay: null, dueDay: null, ...defaultScheduleState() };
}

/**
 * @param {CreditCardState | undefined} details - A loaded row (or any object carrying the card fields).
 * @returns {CreditCardState} Only the card fields, defaults when there is no row.
 */
export function creditCardStateOf(details: CreditCardState | undefined): CreditCardState {
  if (!details) {
    return defaultCreditCardState();
  }

  const { closingDay, dueDay } = details;

  return { closingDay, dueDay, ...scheduleStateOf(details) };
}

/**
 * Merges the sent `credit_card` fields onto `base` (`null` clears a field, an
 * absent one is unchanged). Setting `due_day` for the first time sets an
 * unset, unsent `bills_from` to `today`.
 * @param {CreditCardState} base - The stored (or default) details.
 * @param {CreditCardDetailsDto} dto - The validated nested body.
 * @param {string} today - Today (UTC), `YYYY-MM-DD`.
 * @returns {CreditCardState} The merged details.
 */
export function mergeCreditCardState(base: CreditCardState, dto: CreditCardDetailsDto, today: string): CreditCardState {
  const merged: CreditCardState = { ...base };

  for (const [field, property] of COPIED_FIELDS) {
    if (dto[field] !== undefined) {
      Object.assign(merged, { [property]: dto[field] });
    }
  }

  applyBillsFromLifecycle(base, merged, dto, today);

  return merged;
}

/**
 * Checks the paired rule on the (merged) details.
 * @param {CreditCardState} state - The details to check.
 * @returns {void}
 * @throws {BadRequestException} When only one of `closing_day` and `due_day` is set.
 */
export function assertCreditCardPairs(state: CreditCardState): void {
  if ((state.closingDay === null) !== (state.dueDay === null)) {
    throw new BadRequestException('credit_card.closing_day and credit_card.due_day must be set together');
  }
}

/**
 * @param {CreditCardState} state - The details.
 * @param {AccountRef | null} [payingAccount] - The default paying account's ref, if loaded.
 * @returns {CreditCardResponse} The nested `credit_card` response object.
 */
export function serializeCreditCardState(state: CreditCardState, payingAccount: AccountRef | null = null): CreditCardResponse {
  return {
    closing_day: state.closingDay,
    due_day: state.dueDay,
    ...serializeScheduleFields(state, payingAccount),
  };
}
