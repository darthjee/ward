import { BadRequestException } from '@nestjs/common';
import { Equals } from 'class-validator';
import { ErrorCodes } from '../../../core/http/error-codes.js';

/**
 * Request body for `PATCH /bank/reminder-notifications/:id.json`, taken through `@StrictBody()`:
 * exactly `{ "read": true }`.
 */
export class MarkReminderNotificationReadDto {
  @Equals(true)
    read!: boolean;
}

/**
 * Checks the body again after the pipe, which lets an array body (`[]`) through without errors.
 * @param {MarkReminderNotificationReadDto} dto - The validated body.
 * @returns {void}
 * @throws {BadRequestException} 400 `VALIDATION_FAILED` when `read` is not `true`.
 */
export function assertMarksRead(dto: MarkReminderNotificationReadDto): void {
  if (dto.read !== true) {
    throw new BadRequestException({ code: ErrorCodes.VALIDATION_FAILED, message: 'read must be true' });
  }
}
