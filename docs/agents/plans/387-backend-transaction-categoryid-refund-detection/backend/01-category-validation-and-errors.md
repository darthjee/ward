# Category validation and errors

Add the pieces that reject a bad `category_id` with one generic 422 `CATEGORY_NOT_FOUND`.

- Add the error code and a `categoryNotFoundInBody()` body-reference error.
- Add `MYSQL_NO_REFERENCED_ROW = 'ER_NO_REFERENCED_ROW_2'` (1452) and a `mapMissingCategory(write)`
  helper that turns it into the same 422. The `account_id` and `transfer_id` FKs raise 1452 too,
  so map only when a non-null `category_id` was sent.
- Add `CategoryService.assertAssignable(owner, categoryId, currentCategoryId?)`, using
  `ownerWhere(owner)`. Unknown, other-owner and wrong-context ids fail. An archived category fails
  unless it is the one the row already has. Return the category `kind`.

## Files to Change
- `backend/src/core/http/error-codes.ts` — add `CATEGORY_NOT_FOUND`
- `backend/src/bank/body-reference-errors.ts` — add `categoryNotFoundInBody()`
- `backend/src/bank/mysql-errors.ts` — add the 1452 constant
- `backend/src/bank/categories/category-conflicts.ts` — add `mapMissingCategory`
- `backend/src/bank/categories/category.service.ts` — add `assertAssignable`
