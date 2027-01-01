import { Transform } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { MaxCodePoints } from '../../../core/validation/string-validators.js';
import {
  DESCRIPTION_MAX_LENGTH,
  IsCalendarDate,
  IsOptionalNonNull,
  MAX_INT_COLUMN,
  NOTES_MAX_LENGTH,
  trimToNull,
} from '../../dto/field-validators.js';
import type { TransferFrequency } from '../../entities/transfer-schedule.entity.js';

/** The frequencies a schedule accepts. */
export const TRANSFER_FREQUENCIES: readonly TransferFrequency[] = ['monthly', 'yearly'];

/**
 * Request body for `POST <base>/transfer-schedules.json`, taken through `@StrictBody()`: unknown
 * fields (owner fields, ids, `status`) answer 400. `amount` is checked by the service, in the
 * source account's currency, as are the `due_month` / `frequency` and `ends_on` / `starts_on` pairs.
 */
export class CreateTransferScheduleDto {
  @IsInt()
  @Min(1)
  @Max(MAX_INT_COLUMN)
    source_account_id!: number;

  @IsInt()
  @Min(1)
  @Max(MAX_INT_COLUMN)
    destination_account_id!: number;

  @IsString()
    amount!: string;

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

  @IsIn(TRANSFER_FREQUENCIES)
    frequency!: TransferFrequency;

  @IsInt()
  @Min(1)
  @Max(31)
    due_day!: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(12)
    due_month?: number | null;

  @IsOptionalNonNull()
  @IsCalendarDate()
    starts_on?: string;

  @IsOptional()
  @IsCalendarDate()
    ends_on?: string | null;
}
