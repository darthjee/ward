import { IsIn, IsOptional, IsString } from 'class-validator';
import { MaxCodePoints } from '../../../core/validation/string-validators.js';
import { ACCOUNT_TYPE_MAX_LENGTH } from '../../dto/field-validators.js';

/**
 * Query of `GET <base>/accounts.json`: `type` (default `regular`; a type
 * without a registered handler answers 400) and `archived` (`true` also lists
 * archived accounts; default `false`). A repeated parameter answers 400.
 */
export class ListAccountsQueryDto {
  @IsOptional()
  @IsString()
  @MaxCodePoints(ACCOUNT_TYPE_MAX_LENGTH)
    type?: string;

  @IsOptional()
  @IsIn(['true', 'false'])
    archived?: 'true' | 'false';
}
