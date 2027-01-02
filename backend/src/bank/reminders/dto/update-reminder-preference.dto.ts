import { IsBoolean, IsIn } from 'class-validator';
import { IsOptionalNonNull } from '../../dto/field-validators.js';
import { REMINDER_LEAD_DAYS, type ReminderLeadDays } from '../../entities/reminder-preference.entity.js';

/**
 * Request body for `PATCH /bank/reminders.json`, taken through `@StrictBody()`. Every field is
 * optional and rejects `null`; the service refuses a body carrying none of them.
 */
export class UpdateReminderPreferenceDto {
  @IsOptionalNonNull()
  @IsBoolean()
    enabled?: boolean;

  @IsOptionalNonNull()
  @IsBoolean()
    in_app_enabled?: boolean;

  @IsOptionalNonNull()
  @IsIn(REMINDER_LEAD_DAYS)
    lead_days?: ReminderLeadDays;
}
