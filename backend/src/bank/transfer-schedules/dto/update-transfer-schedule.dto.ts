import { Transform } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { MaxCodePoints } from '../../../core/validation/string-validators.js';
import {
  DESCRIPTION_MAX_LENGTH,
  IsCalendarDate,
  IsOptionalNonNull,
  MAX_INT_COLUMN,
  NOTES_MAX_LENGTH,
  trimToNull,
} from '../../dto/field-validators.js';

/**
 * Request body for `PATCH <base>/transfer-schedules/:scheduleId.json`, taken through
 * `@StrictBody()`. Every field is optional (an empty body answers 400); `null` clears
 * `description`, `notes` and `ends_on`. `frequency` and `status` are not declared, so sending
 * them answers 400.
 */
export class UpdateTransferScheduleDto {
  @IsOptionalNonNull()
  @IsInt()
  @Min(1)
  @Max(MAX_INT_COLUMN)
    source_account_id?: number;

  @IsOptionalNonNull()
  @IsInt()
  @Min(1)
  @Max(MAX_INT_COLUMN)
    destination_account_id?: number;

  @IsOptionalNonNull()
  @IsString()
    amount?: string;

  @Transform(trimToNull)
  @IsOptional()
  @IsString()
  @MaxCodePoints(DESCRIPTION_MAX_LENGTH)
    description?: string | null;

  @Transform(trimToNull)
  @IsOptional()
  @IsString()
  @MaxCodePoints(NOTES_MAX_LENGTH)
    notes?: string | null;

  @IsOptionalNonNull()
  @IsInt()
  @Min(1)
  @Max(31)
    due_day?: number;

  @IsOptionalNonNull()
  @IsInt()
  @Min(1)
  @Max(12)
    due_month?: number;

  @IsOptionalNonNull()
  @IsCalendarDate()
    starts_on?: string;

  @IsOptional()
  @IsCalendarDate()
    ends_on?: string | null;
}
