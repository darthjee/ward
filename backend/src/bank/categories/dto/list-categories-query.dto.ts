import { IsIn, IsOptional } from 'class-validator';

/**
 * Query of `GET <base>/categories.json`: `archived` (`true` also lists archived categories;
 * default `false`). A repeated parameter answers 400.
 */
export class ListCategoriesQueryDto {
  @IsOptional()
  @IsIn(['true', 'false'])
    archived?: 'true' | 'false';
}
