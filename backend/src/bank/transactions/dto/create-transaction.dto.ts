import { Transform } from 'class-transformer';
import { IsInt, IsNotEmpty, IsOptional, IsString, Max, Min } from 'class-validator';
import { MAX_ID } from '../../../core/validation/parse-id.js';
import { MaxCodePoints, trimString } from '../../../core/validation/string-validators.js';
import {
  COUNTERPARTY_MAX_LENGTH,
  DESCRIPTION_MAX_LENGTH,
  IsLedgerDate,
  NOTES_MAX_LENGTH,
  trimToNull,
} from '../../dto/field-validators.js';

/**
 * Request body for `POST <base>/accounts/:accountId/transactions.json`, taken
 * through `@StrictBody()`: `account_id`, owner fields, `sent_to_accountant_at`
 * and computed fields (`balance`) are not declared, so they answer 400.
 * `amount` is a signed decimal string, validated against the **account's**
 * currency by the service (non-zero, its exponent, at most 10^13 minor units).
 */
export class CreateTransactionDto {
  @IsLedgerDate()
    date!: string;

  @IsString()
    amount!: string;

  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxCodePoints(DESCRIPTION_MAX_LENGTH)
    description!: string;

  @IsOptional()
  @IsString()
  @MaxCodePoints(NOTES_MAX_LENGTH)
    notes?: string | null;

  @Transform(trimToNull)
  @IsOptional()
  @IsString()
  @MaxCodePoints(COUNTERPARTY_MAX_LENGTH)
    counterparty?: string | null;

  /** A category of the active owner; `null` clears it, omitted leaves it unchanged. */
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(MAX_ID)
    category_id?: number | null;
}
