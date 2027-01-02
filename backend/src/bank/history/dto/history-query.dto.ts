import { IsOptional } from 'class-validator';
import { IsCalendarDate, IsLedgerDate } from '../../dto/field-validators.js';

/**
 * Query of `GET <base>/accounts/:accountId/history.json`, both parameters optional. Bound through
 * `@StrictQuery()`: unknown, repeated, empty and malformed values answer 400.
 */
export class HistoryQueryDto {
  @IsOptional()
  @IsCalendarDate()
    from?: string;

  @IsOptional()
  @IsLedgerDate()
    to?: string;
}
