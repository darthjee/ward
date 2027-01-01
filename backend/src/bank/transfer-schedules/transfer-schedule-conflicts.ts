import { ConflictException } from '@nestjs/common';
import { ErrorCodes } from '../../core/http/error-codes.js';

/**
 * @returns {ConflictException} 409: a `stopped` schedule only accepts delete.
 */
export function scheduleStopped(): ConflictException {
  return new ConflictException({
    code: ErrorCodes.SCHEDULE_STOPPED,
    message: 'This scheduled transfer is stopped.',
  });
}

/**
 * @returns {ConflictException} 409: the owner has the most non-stopped schedules allowed.
 */
export function transferScheduleLimit(): ConflictException {
  return new ConflictException({
    code: ErrorCodes.TRANSFER_SCHEDULE_LIMIT,
    message: 'The limit of scheduled transfers was reached.',
  });
}
