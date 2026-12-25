import { ConflictException } from '@nestjs/common';
import { ErrorCodes } from '../../core/http/error-codes.js';
import { isMysqlError, MYSQL_DUPLICATE_ENTRY } from '../mysql-errors.js';

/**
 * @returns {ConflictException} 409: an active category of the same owner already has this name.
 */
export function categoryNameTaken(): ConflictException {
  return new ConflictException({
    code: ErrorCodes.CATEGORY_NAME_TAKEN,
    message: 'An active category with this name already exists',
  });
}

/**
 * @returns {ConflictException} 409: the category has transactions, so it cannot be deleted.
 */
export function categoryHasTransactions(): ConflictException {
  return new ConflictException({
    code: ErrorCodes.CATEGORY_HAS_TRANSACTIONS,
    message: 'The category has transactions and cannot be deleted; archive it instead',
  });
}

/**
 * Runs a category write, mapping a unique-index violation (the per-owner active-name indexes,
 * `ER_DUP_ENTRY`) to {@link categoryNameTaken}.
 * @param {() => Promise<T>} write - The write.
 * @returns {Promise<T>} The write's result.
 * @throws {ConflictException} 409 on a name clash.
 */
export async function mapCategoryNameClash<T>(write: () => Promise<T>): Promise<T> {
  try {
    return await write();
  } catch (error) {
    if (isMysqlError(error, MYSQL_DUPLICATE_ENTRY)) {
      throw categoryNameTaken();
    }

    throw error;
  }
}
