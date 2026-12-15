import { IsInt, Max, Min } from 'class-validator';
import { MAX_INT_COLUMN } from '../../dto/field-validators.js';

/**
 * Request body for `POST <base>/accounts/:accountId/transactions/:transactionId/transfer.json`
 * (link the path row to an existing counterpart row as a transfer), taken through
 * `@StrictBody()`: unknown fields answer 400.
 */
export class LinkTransferDto {
  @IsInt()
  @Min(1)
  @Max(MAX_INT_COLUMN)
    counterpart_transaction_id!: number;
}
