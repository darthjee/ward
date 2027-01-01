import { ConflictException, UnprocessableEntityException } from '@nestjs/common';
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

/**
 * @returns {UnprocessableEntityException} 422: the date cannot be skipped.
 */
export function invalidOccurrence(): UnprocessableEntityException {
  return new UnprocessableEntityException({
    code: ErrorCodes.INVALID_OCCURRENCE,
    message: 'This date cannot be skipped.',
  });
}

/**
 * @returns {ConflictException} 409: the period already has an outcome.
 */
export function occurrenceAlreadyRecorded(): ConflictException {
  return new ConflictException({
    code: ErrorCodes.OCCURRENCE_ALREADY_RECORDED,
    message: 'This period already has a recorded occurrence.',
  });
}

/**
 * @returns {ConflictException} 409: there is no skipped occurrence from today on at that date.
 */
export function occurrenceNotSkipped(): ConflictException {
  return new ConflictException({
    code: ErrorCodes.OCCURRENCE_NOT_SKIPPED,
    message: 'This occurrence cannot be unskipped.',
  });
}
