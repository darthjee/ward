import { BadRequestException } from '@nestjs/common';
import { Transform } from 'class-transformer';
import { Allow, IsOptional, IsString } from 'class-validator';
import { ErrorCodes } from '../../../core/http/error-codes.js';
import { MaxCodePoints } from '../../../core/validation/string-validators.js';
import { IsCalendarDate, trimToNull } from '../../dto/field-validators.js';
import type { LedgerFilter } from '../ledger.query.js';

/** Longest accepted ledger search text, in code points (after trimming). */
export const LEDGER_SEARCH_MAX_LENGTH = 255;

/**
 * Query of `GET <base>/accounts/:accountId/transactions.json`, every parameter
 * optional. Bound through `@StrictQuery()`: unknown parameters answer 400, and
 * so do repeated ones. `page` is parsed by `parsePage`; a blank `q` is no
 * filter; an empty date is invalid.
 */
export class ListLedgerQueryDto {
  @Allow()
    page?: unknown;

  @IsOptional()
  @IsCalendarDate()
    date_from?: string;

  @IsOptional()
  @IsCalendarDate()
    date_to?: string;

  @IsOptional()
  @Transform(trimToNull)
  @IsString()
  @MaxCodePoints(LEDGER_SEARCH_MAX_LENGTH)
    q?: string | null;
}

/**
 * Turns an already-validated query into the ledger filter, checking the range:
 * equal dates are one inclusive day, `date_from` after `date_to` is not allowed.
 * @param {ListLedgerQueryDto} query - The validated query.
 * @returns {LedgerFilter} The filter (every field `undefined` when not filtering).
 * @throws {BadRequestException} 400 `VALIDATION_FAILED` for a reversed range.
 */
export function toLedgerFilter(query: ListLedgerQueryDto): LedgerFilter {
  const { date_from: dateFrom, date_to: dateTo } = query;

  if (dateFrom && dateTo && dateFrom > dateTo) {
    throw new BadRequestException({ code: ErrorCodes.VALIDATION_FAILED, message: 'date_from must not be after date_to' });
  }

  return { dateFrom, dateTo, q: query.q ?? undefined };
}
