import { Transform } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { MaxCodePoints, trimString } from '../../../core/validation/string-validators.js';
import {
  DESCRIPTION_MAX_LENGTH,
  IsLedgerDate,
  MAX_INT_COLUMN,
  NOTES_MAX_LENGTH,
} from '../../dto/field-validators.js';

/**
 * Request body for `POST <base>/accounts/:accountId/transfers.json` (the path
 * account is the source), taken through `@StrictBody()`: unknown fields answer
 * 400. `amount` is a positive decimal string, validated against the **source**
 * account's currency by `transferInput()`. A blank `description` or `notes` is
 * treated as absent.
 */
export class CreateTransferDto {
  @IsInt()
  @Min(1)
  @Max(MAX_INT_COLUMN)
    destination_account_id!: number;

  @IsString()
    amount!: string;

  @IsLedgerDate()
    date!: string;

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxCodePoints(DESCRIPTION_MAX_LENGTH)
    description?: string | null;

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxCodePoints(NOTES_MAX_LENGTH)
    notes?: string | null;
}
