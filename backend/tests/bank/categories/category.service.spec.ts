import type { Repository } from 'typeorm';
import { CategoryService } from '../../../src/bank/categories/category.service.js';
import type { Category } from '../../../src/bank/entities/category.entity.js';
import type { Transaction } from '../../../src/bank/entities/transaction.entity.js';
import { createInMemoryBankRepos, type InMemoryBankRepos } from '../../support/bank/in-memory/in-memory-bank-repos.js';
import { mysqlError } from '../../support/bank/in-memory/in-memory-where.js';

// The races and unexpected errors the e2e specs cannot reach.

const ALICE = { kind: 'user', userId: 7 } as const;

describe('CategoryService', () => {
  let repos: InMemoryBankRepos;
  let service: CategoryService;
  let id: number;

  beforeEach(async () => {
    repos = createInMemoryBankRepos();
    service = new CategoryService(
      repos.categories as unknown as Repository<Category>,
      repos.transactions as unknown as Repository<Transaction>,
    );
    ({ id } = await service.create(ALICE, { name: 'Food', kind: 'expense' }));
  });

  it('never re-inserts a category deleted while being updated', async () => {
    const update = repos.categories.update;
    repos.categories.update = async (where, fields) => {
      repos.categories.rows.splice(0);
      return update(where, fields);
    };

    await expect(service.update(ALICE, id, { name: 'Meals' })).rejects.toMatchObject({ status: 404 });
    expect(repos.categories.rows).toEqual([]);
  });

  it('writes nothing when archive or unarchive changes nothing', async () => {
    const update = jest.spyOn(repos.categories, 'update');

    await service.unarchive(ALICE, id);
    await service.archive(ALICE, id);
    await service.archive(ALICE, id);

    expect(update).toHaveBeenCalledTimes(1);
  });

  it('maps a referencing row slipping in before the delete to CATEGORY_HAS_TRANSACTIONS', async () => {
    repos.categories.delete = async () => {
      throw mysqlError('ER_ROW_IS_REFERENCED_2');
    };

    await expect(service.delete(ALICE, id)).rejects.toMatchObject({ response: { code: 'CATEGORY_HAS_TRANSACTIONS' } });
  });

  it('rethrows any other delete error', async () => {
    const failure = mysqlError('ER_LOCK_DEADLOCK');
    repos.categories.delete = async () => {
      throw failure;
    };

    await expect(service.delete(ALICE, id)).rejects.toBe(failure);
  });

  it('rethrows any other write error', async () => {
    const failure = new Error('boom');
    repos.categories.update = async () => {
      throw failure;
    };

    await expect(service.update(ALICE, id, { name: 'Meals' })).rejects.toBe(failure);
  });
});
