import { BadRequestException } from '@nestjs/common';
import { Allow } from 'class-validator';
import { ErrorCodes } from '../../../core/http/error-codes.js';
import { parsePage } from '../../pagination.js';

/**
 * Query of `GET <base>/reminder-notifications.json`. Bound through `@StrictQuery()`: unknown
 * parameters answer 400. `page` is parsed by {@link parseInboxPage}.
 */
export class ListReminderNotificationsQueryDto {
  @Allow()
    page?: unknown;
}

/**
 * `parsePage` (which also rejects a repeated `page`), answering the inbox's error code.
 * @param {unknown} raw - The raw query value.
 * @returns {number} The requested page, `1` when absent.
 * @throws {BadRequestException} 400 `VALIDATION_FAILED` when `raw` is not a positive integer.
 */
export function parseInboxPage(raw: unknown): number {
  try {
    return parsePage(raw);
  } catch (error) {
    if (error instanceof BadRequestException) {
      throw new BadRequestException({ code: ErrorCodes.VALIDATION_FAILED, message: error.message });
    }
    throw error;
  }
}
