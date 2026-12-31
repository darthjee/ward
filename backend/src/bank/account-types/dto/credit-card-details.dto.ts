import { IsBoolean, IsInt, IsOptional, Max, Min } from 'class-validator';
import { IsCalendarDate, IsOptionalNonNull, MAX_INT_COLUMN } from '../../dto/field-validators.js';

/**
 * The nested `credit_card` object of an account body. Every field is
 * optional, and all but `show_in_calendar` accept `null` (clears it). Only
 * formats and ranges are checked here: the paired rule (`closing_day` ↔
 * `due_day`) runs in the credit card handler, on the merged state for a
 * PATCH. Unknown keys answer 400 through the strict pipe's whitelist.
 */
export class CreditCardDetailsDto {
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(31)
    closing_day?: number | null;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(31)
    due_day?: number | null;

  @IsOptional()
  @IsCalendarDate()
    bills_from?: string | null;

  @IsOptionalNonNull()
  @IsBoolean()
    show_in_calendar?: boolean;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(MAX_INT_COLUMN)
    paying_account_id?: number | null;
}
