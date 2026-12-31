import { IsBoolean, IsIn } from 'class-validator';
import { IsOptionalNonNull } from '../../dto/field-validators.js';
import { REMINDER_LEAD_DAYS, type ReminderLeadDays } from '../../entities/reminder-preference.entity.js';

/**
 * Request body for `PATCH /bank/reminders.json`, taken through `@StrictBody()`. Both fields are
 * optional and reject `null`; the service refuses a body carrying neither.
 */
export class UpdateReminderPreferenceDto {
  @IsOptionalNonNull()
  @IsBoolean()
    enabled?: boolean;

  @IsOptionalNonNull()
  @IsIn(REMINDER_LEAD_DAYS)
    lead_days?: ReminderLeadDays;
}
