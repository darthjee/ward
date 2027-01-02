import { Transform } from 'class-transformer';
import { IsIn, IsInt, IsNotEmpty, IsOptional, IsString, Max, Min } from 'class-validator';
import { MAX_ID } from '../../../core/validation/parse-id.js';
import { MaxCodePoints, trimString } from '../../../core/validation/string-validators.js';
import {
  COUNTERPARTY_MAX_LENGTH,
  DESCRIPTION_MAX_LENGTH,
  IsLedgerDate,
  IsOptionalNonNull,
  NOTES_MAX_LENGTH,
  trimToNull,
} from '../../dto/field-validators.js';
import { TRANSACTION_CLASSIFICATIONS, type TransactionClassification } from '../transaction-classification.js';

/**
 * Request body for `PATCH <base>/accounts/:accountId/transactions/:transactionId.json`:
 * the fields of `CreateTransactionDto`, all optional (`notes: null` clears the
 * notes). Taken through `@StrictBody()`, so a transaction can never move to
 * another account and owner or computed fields answer 400.
 */
export class UpdateTransactionDto {
  @IsOptionalNonNull()
  @IsLedgerDate()
    date?: string;

  @IsOptionalNonNull()
  @IsString()
    amount?: string;

  @IsOptionalNonNull()
  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxCodePoints(DESCRIPTION_MAX_LENGTH)
    description?: string;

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

  /** Movement classification, accepted on investment accounts only; `null` is rejected. */
  @IsOptionalNonNull()
  @IsIn(TRANSACTION_CLASSIFICATIONS)
    classification?: TransactionClassification;
}
