// The body rules of a transfer schedule that depend on more than one field or on the source
// account, all answering `400 VALIDATION_FAILED`.

import { BadRequestException } from '@nestjs/common';
import { ErrorCodes } from '../../core/http/error-codes.js';
import { InvalidAmountError, parseAmount } from '../currency.js';
import type { TransferFrequency, TransferSchedule } from '../entities/transfer-schedule.entity.js';
import type { CreateTransferScheduleDto } from './dto/create-transfer-schedule.dto.js';

// An unsigned (or `+`) decimal, and one that is nothing but zeros.
const DECIMAL_PATTERN = /^\+?\d{1,32}(\.\d{1,32})?$/;
const ZERO_PATTERN = /^[+0.]+$/;

/** The schedule fields a create body gives, apart from the accounts and the amount. */
export type ScheduleTerms = Pick<
  TransferSchedule,
  'description' | 'notes' | 'frequency' | 'dueDay' | 'dueMonth' | 'startsOn' | 'endsOn'
>;

/**
 * @param {string} message - The static message.
 * @returns {BadRequestException} 400 `VALIDATION_FAILED`.
 */
export function invalidSchedule(message: string): BadRequestException {
  return new BadRequestException({ code: ErrorCodes.VALIDATION_FAILED, message });
}

/**
 * @param {TransferFrequency} frequency - The schedule's frequency.
 * @param {number | null} dueMonth - The resulting due month.
 * @returns {void}
 * @throws {BadRequestException} When a yearly schedule lacks a month or a monthly one has one.
 */
export function assertDueMonth(frequency: TransferFrequency, dueMonth: number | null): void {
  if (frequency === 'yearly' && dueMonth === null) {
    throw invalidSchedule('due_month is required for a yearly schedule');
  }

  if (frequency === 'monthly' && dueMonth !== null) {
    throw invalidSchedule('due_month is not allowed on a monthly schedule');
  }
}

/**
 * @param {string} startsOn - The resulting start date.
 * @param {string | null} endsOn - The resulting end date.
 * @returns {void}
 * @throws {BadRequestException} When `ends_on` is before `starts_on`.
 */
export function assertEndsOn(startsOn: string, endsOn: string | null): void {
  if (endsOn !== null && endsOn < startsOn) {
    throw invalidSchedule('ends_on must not be before starts_on');
  }
}

/**
 * Parses a positive amount in the source account's currency. Without a currency (the source does
 * not resolve) only the form is checked, and the returned value must not be used: the account
 * check answers `422` next.
 * @param {string} raw - The decimal string sent.
 * @param {string | null} currency - The source currency, or `null`.
 * @returns {bigint} The amount in minor units (`0n` without a currency).
 * @throws {BadRequestException} When the amount is not a positive decimal string, has too many
 *   decimals or is over 10^13 minor units.
 */
export function scheduleAmount(raw: string, currency: string | null): bigint {
  if (!DECIMAL_PATTERN.test(raw) || ZERO_PATTERN.test(raw)) {
    throw invalidSchedule('amount must be a positive decimal string');
  }

  return currency === null ? 0n : amountIn(raw, currency);
}

/**
 * @param {string} raw - A positive decimal string.
 * @param {string} currency - The source currency.
 * @returns {bigint} The amount in minor units.
 * @throws {BadRequestException} 400 `VALIDATION_FAILED` for too many decimals or too large an amount.
 */
function amountIn(raw: string, currency: string): bigint {
  try {
    return parseAmount(raw, currency);
  } catch (error) {
    if (error instanceof InvalidAmountError) {
      throw invalidSchedule(`amount ${error.message}`);
    }

    throw error;
  }
}

/**
 * @param {CreateTransferScheduleDto} dto - The validated body.
 * @param {string} today - Today (UTC), the default `starts_on`.
 * @returns {ScheduleTerms} The schedule's terms.
 * @throws {BadRequestException} For a wrong `due_month` or an `ends_on` before `starts_on`.
 */
export function createTerms(dto: CreateTransferScheduleDto, today: string): ScheduleTerms {
  const dueMonth = dto.due_month ?? null;
  const startsOn = dto.starts_on ?? today;
  const endsOn = dto.ends_on ?? null;
  assertDueMonth(dto.frequency, dueMonth);
  assertEndsOn(startsOn, endsOn);

  return {
    description: dto.description ?? null,
    notes: dto.notes ?? null,
    frequency: dto.frequency,
    dueDay: dto.due_day,
    dueMonth,
    startsOn,
    endsOn,
  };
}
