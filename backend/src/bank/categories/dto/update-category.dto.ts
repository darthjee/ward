import { Transform } from 'class-transformer';
import { IsIn, IsNotEmpty, IsString } from 'class-validator';
import { MaxCodePoints, trimString } from '../../../core/validation/string-validators.js';
import { CATEGORY_NAME_MAX_LENGTH, IsOptionalNonNull } from '../../dto/field-validators.js';
import { CATEGORY_KINDS, type CategoryKind } from '../../entities/category.entity.js';

/**
 * Request body for `PATCH <base>/categories/:id.json`, taken through `@StrictBody()`. Both
 * fields are optional and reject `null`; anything else answers 400.
 */
export class UpdateCategoryDto {
  @IsOptionalNonNull()
  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxCodePoints(CATEGORY_NAME_MAX_LENGTH)
    name?: string;

  @IsOptionalNonNull()
  @IsIn(CATEGORY_KINDS)
    kind?: CategoryKind;
}
