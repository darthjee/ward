import { createInMemoryBankRepo, type InMemoryBankRepo } from './in-memory-bank-repos.js';
import { matches, mysqlError, type Where } from './in-memory-where.js';
import { Category } from '../../../../src/bank/entities/category.entity.js';
import type { Transaction } from '../../../../src/bank/entities/transaction.entity.js';

export type InMemoryCategoryRepo = InMemoryBankRepo<Category>;

function checkActiveName(category: Category, others: Category[]): void {
  const clash = !category.archivedAt && others.some((other) =>
    !other.archivedAt &&
    other.userId === category.userId &&
    other.organizationId === category.organizationId &&
    other.name.toLowerCase() === category.name.toLowerCase());

  if (clash) {
    throw mysqlError('ER_DUP_ENTRY');
  }
}

/**
 * The `bank_categories` stand-in: the per-owner active-name unique indexes (also on `update()`,
 * unlike the generic fake) and the transactions' `ON DELETE RESTRICT` FK.
 */
export function createInMemoryCategoryRepo(transactions: { rows: Transaction[] }): InMemoryCategoryRepo {
  const categories = createInMemoryBankRepo(Category, checkActiveName);
  const update = categories.update;
  const remove = categories.delete;

  categories.update = async (where: Where, fields: Partial<Category>) => {
    for (const row of categories.rows.filter((candidate) => matches(candidate, where))) {
      checkActiveName(Object.assign(new Category(), row, fields), categories.rows.filter((other) => other !== row));
    }

    return update(where, fields);
  };
  categories.delete = async (where: Where) => {
    const doomed = new Set(categories.rows.filter((row) => matches(row, where)).map((row) => row.id));

    if (transactions.rows.some((row) => doomed.has(row.categoryId as number))) throw mysqlError('ER_ROW_IS_REFERENCED_2');

    return remove(where);
  };

  return categories;
}
