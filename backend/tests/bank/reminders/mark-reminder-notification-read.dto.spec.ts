import { BadRequestException } from '@nestjs/common';
import {
  assertMarksRead,
  type MarkReminderNotificationReadDto,
} from '../../../src/bank/reminders/dto/mark-reminder-notification-read.dto.js';

describe('assertMarksRead', () => {
  it('accepts a body that marks the item read', () => {
    expect(() => assertMarksRead({ read: true })).not.toThrow();
  });

  // What the validation pipe may let through for an array body.
  it('rejects an array', () => {
    expect(() => assertMarksRead([] as unknown as MarkReminderNotificationReadDto)).toThrow(BadRequestException);
  });
});
