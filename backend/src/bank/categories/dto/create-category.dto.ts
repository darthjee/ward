import { Transform } from 'class-transformer';
import { IsIn, IsNotEmpty, IsString } from 'class-validator';
import { MaxCodePoints, trimString } from '../../../core/validation/string-validators.js';
import { CATEGORY_NAME_MAX_LENGTH } from '../../dto/field-validators.js';
import { CATEGORY_KINDS, type CategoryKind } from '../../entities/category.entity.js';

/**
 * Request body for `POST <base>/categories.json`, taken through `@StrictBody()`: owner fields,
 * ids and `archived_at` are not declared, so they answer 400.
 */
export class CreateCategoryDto {
  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxCodePoints(CATEGORY_NAME_MAX_LENGTH)
    name!: string;

  @IsIn(CATEGORY_KINDS)
    kind!: CategoryKind;
}
