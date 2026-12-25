import type { DataSource } from 'typeorm';
import { CategoryService } from '../../../src/bank/categories/category.service.js';
import { Category } from '../../../src/bank/entities/category.entity.js';
import { Transaction } from '../../../src/bank/entities/transaction.entity.js';
import { insertAccount, insertTransaction, TRANSACTIONS } from '../../support/database/integration/bank-seed.js';
import { useMigratedDataSource } from '../../support/database/integration/migrated-data-source.js';

const ALICE = { kind: 'user', userId: 1 } as const;
const codeOf = (code: string) => ({ response: { code } });

describe('categories (MySQL)', () => {
  const dataSource = useMigratedDataSource();
  let ds: DataSource;
  let service: CategoryService;

  beforeAll(() => {
    ds = dataSource();
    service = new CategoryService(ds.getRepository(Category), ds.getRepository(Transaction));
  });

  const create = (name: string) => service.create(ALICE, { name, kind: 'expense' });

  async function referenced(): Promise<number> {
    const { id } = await create('Food');
    await insertTransaction(ds, await insertAccount(ds, { userId: 1 }, 'Checking'));
    await ds.query(`UPDATE ${TRANSACTIONS} SET category_id = ?`, [id]);
    return id;
  }

  it('treats names differing only by case as taken, but not by accents', async () => {
    await create('Água');

    await expect(create('ÁGUA')).rejects.toMatchObject(codeOf('CATEGORY_NAME_TAKEN'));
    await expect(create('Agua')).resolves.toMatchObject({ name: 'Agua' });
  });

  it('answers CATEGORY_NAME_TAKEN to a rename or unarchive onto an active name', async () => {
    const archived = await create('Food');
    await service.archive(ALICE, archived.id);
    await create('food');
    const rent = await create('Rent');

    await expect(service.update(ALICE, rent.id, { name: 'FOOD' })).rejects.toMatchObject(codeOf('CATEGORY_NAME_TAKEN'));
    await expect(service.unarchive(ALICE, archived.id)).rejects.toMatchObject(codeOf('CATEGORY_NAME_TAKEN'));
  });

  it('refuses to delete a category a transaction references', async () => {
    const id = await referenced();

    await expect(service.delete(ALICE, id)).rejects.toMatchObject(codeOf('CATEGORY_HAS_TRANSACTIONS'));
    expect(await service.list(ALICE)).toHaveLength(1);
  });

  it('maps the FK refusal to the same 409 when the pre-check misses the reference', async () => {
    const id = await referenced();
    const blind = { existsBy: async () => false } as never;

    await expect(new CategoryService(ds.getRepository(Category), blind).delete(ALICE, id))
      .rejects.toMatchObject(codeOf('CATEGORY_HAS_TRANSACTIONS'));
  });

  it('deletes an unreferenced category', async () => {
    const { id } = await create('Food');

    await service.delete(ALICE, id);

    expect(await service.list(ALICE, true)).toEqual([]);
  });
});
