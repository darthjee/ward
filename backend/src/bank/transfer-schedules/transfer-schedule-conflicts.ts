import { ConflictException } from '@nestjs/common';
import { ErrorCodes } from '../../core/http/error-codes.js';

/**
 * @returns {ConflictException} 409: the owner has the most non-stopped schedules allowed.
 */
export function transferScheduleLimit(): ConflictException {
  return new ConflictException({
    code: ErrorCodes.TRANSFER_SCHEDULE_LIMIT,
    message: 'The limit of scheduled transfers was reached.',
  });
}
