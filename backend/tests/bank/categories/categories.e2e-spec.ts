import type { INestApplication } from '@nestjs/common';
import { ALICE, ALICE_ORG, base, buildBankTestApp, createAccount, send } from '../../support/bank/build-bank-test-app.js';
import { createCategory } from '../../support/bank/categories/categories-e2e.js';
import type { InMemoryBankRepos } from '../../support/bank/in-memory/in-memory-bank-repos.js';

jest.mock('../../../src/bank/transactions/ledger.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/accounts/account-balances.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));

// Category CRUD, validation, listing, archive and the guarded delete.

describe('bank category routes (e2e)', () => {
  let app: INestApplication;
  let repos: InMemoryBankRepos;

  beforeEach(async () => {
    ({ app, repos } = await buildBankTestApp());
  }, 30_000);

  afterEach(async () => {
    await app.close();
  });

  const path = (suffix = '', orgId: number | null = null): string => `${base(orgId)}/categories${suffix}.json`;
  const names = async (query = ''): Promise<string[]> =>
    (await send(app, 'get', `${path()}${query}`, ALICE).expect(200)).body.map((category: { name: string }) => category.name);

  describe('create', () => {
    it('answers the public view with a trimmed name and no owner field', async () => {
      const response = await send(app, 'post', path(), ALICE, { name: '  Food  ', kind: 'expense' }).expect(201);

      expect(response.body).toEqual({
        id: expect.any(Number),
        name: 'Food',
        kind: 'expense',
        archived_at: null,
        created_at: expect.any(String),
        updated_at: expect.any(String),
      });
      expect(repos.categories.rows[0]).toMatchObject({ userId: 7, organizationId: null });
    });

    it('stores the organization as the owner on the organization prefix', async () => {
      await createCategory(app, ALICE, ALICE_ORG);

      expect(repos.categories.rows[0]).toMatchObject({ userId: null, organizationId: ALICE_ORG });
    });

    it.each([
      ['no name', { kind: 'income' }],
      ['a blank name', { name: '   ', kind: 'income' }],
      ['a name over 255 characters', { name: 'a'.repeat(256), kind: 'income' }],
      ['a non-string name', { name: 1, kind: 'income' }],
      ['no kind', { name: 'Food' }],
      ['an unknown kind', { name: 'Food', kind: 'other' }],
      ['an owner field', { name: 'Food', kind: 'income', user_id: 8 }],
      ['archived_at', { name: 'Food', kind: 'income', archived_at: null }],
      ['an id', { name: 'Food', kind: 'income', id: 3 }],
    ])('answers 400 for %s', async (_label, body) => {
      await send(app, 'post', path(), ALICE, body).expect(400);

      expect(repos.categories.rows).toEqual([]);
    });
  });

  describe('list', () => {
    it('sorts by name and lists archived categories only with archived=true', async () => {
      await createCategory(app, ALICE, null, { name: 'Salary', kind: 'income' });
      const old = await createCategory(app, ALICE, null, { name: 'Old' });
      await createCategory(app, ALICE, null, { name: 'Food' });
      await send(app, 'post', path(`/${old.id}/archive`), ALICE).expect(200);

      expect(await names()).toEqual(['Food', 'Salary']);
      expect(await names('?archived=false')).toEqual(['Food', 'Salary']);
      expect(await names('?archived=true')).toEqual(['Food', 'Old', 'Salary']);
    });

    it.each(['?archived=yes', '?archived=true&archived=false'])('answers 400 for %s', async (query) => {
      await send(app, 'get', `${path()}${query}`, ALICE).expect(400);
    });

    it('has no detail route', async () => {
      const { id } = await createCategory(app, ALICE, null);

      await send(app, 'get', path(`/${id}`), ALICE).expect(404);
    });
  });

  describe('update', () => {
    it('changes name and kind, together or alone, also while archived', async () => {
      const { id } = await createCategory(app, ALICE, null, { name: 'Food' });
      await send(app, 'post', path(`/${id}/archive`), ALICE).expect(200);

      const both = await send(app, 'patch', path(`/${id}`), ALICE, { name: ' Meals ', kind: 'income' }).expect(200);
      const kindOnly = await send(app, 'patch', path(`/${id}`), ALICE, { kind: 'expense' }).expect(200);
      const empty = await send(app, 'patch', path(`/${id}`), ALICE, {}).expect(200);

      expect(both.body).toMatchObject({ name: 'Meals', kind: 'income', archived_at: expect.any(String) });
      expect(kindOnly.body).toMatchObject({ name: 'Meals', kind: 'expense' });
      expect(empty.body).toEqual(kindOnly.body);
    });

    it.each([
      ['a null name', { name: null }],
      ['a blank name', { name: ' ' }],
      ['a null kind', { kind: null }],
      ['an unknown kind', { kind: 'other' }],
      ['an unknown field', { notes: 'x' }],
    ])('answers 400 for %s', async (_label, body) => {
      const { id } = await createCategory(app, ALICE, null, { name: 'Food' });

      await send(app, 'patch', path(`/${id}`), ALICE, body).expect(400);

      expect(repos.categories.rows[0]).toMatchObject({ name: 'Food', kind: 'expense' });
    });
  });

  describe('name clash', () => {
    it('answers 409 CATEGORY_NAME_TAKEN on create, rename and unarchive', async () => {
      const archived = await createCategory(app, ALICE, null, { name: 'Food' });
      await send(app, 'post', path(`/${archived.id}/archive`), ALICE).expect(200);
      await createCategory(app, ALICE, null, { name: 'food' });
      const other = await createCategory(app, ALICE, null, { name: 'Rent' });

      const create = await send(app, 'post', path(), ALICE, { name: 'FOOD', kind: 'income' }).expect(409);
      const rename = await send(app, 'patch', path(`/${other.id}`), ALICE, { name: 'Food' }).expect(409);
      const unarchive = await send(app, 'post', path(`/${archived.id}/unarchive`), ALICE).expect(409);

      for (const response of [create, rename, unarchive]) {
        expect(response.body.error.code).toBe('CATEGORY_NAME_TAKEN');
      }
    });

    it('is per owner', async () => {
      await createCategory(app, ALICE, null, { name: 'Food' });

      await createCategory(app, ALICE, ALICE_ORG, { name: 'Food' });
    });
  });

  describe('archive / unarchive', () => {
    it('answers 200 and is idempotent', async () => {
      const { id } = await createCategory(app, ALICE, null);

      const first = await send(app, 'post', path(`/${id}/archive`), ALICE).expect(200);
      const second = await send(app, 'post', path(`/${id}/archive`), ALICE).expect(200);
      const restored = await send(app, 'post', path(`/${id}/unarchive`), ALICE).expect(200);
      const again = await send(app, 'post', path(`/${id}/unarchive`), ALICE).expect(200);

      expect(second.body).toEqual(first.body);
      expect(first.body.archived_at).toEqual(expect.any(String));
      expect(restored.body.archived_at).toBeNull();
      expect(again.body).toEqual(restored.body);
    });
  });

  describe('delete', () => {
    it('answers 204 for a category without transactions', async () => {
      const { id } = await createCategory(app, ALICE, null);

      await send(app, 'delete', path(`/${id}`), ALICE).expect(204);

      expect(repos.categories.rows).toEqual([]);
    });

    it('answers 409 CATEGORY_HAS_TRANSACTIONS while a transaction references it', async () => {
      const { id } = await createCategory(app, ALICE, null);
      const account = await createAccount(app, ALICE, null, { opening_date: '2026-01-01' });
      const transactions = `/bank/accounts/${account.id}/transactions.json`;
      const created = await send(app, 'post', transactions, ALICE, { date: '2026-01-02', amount: '-1', description: 'x' }).expect(201);
      repos.transactions.rows[0].categoryId = id;

      const response = await send(app, 'delete', path(`/${id}`), ALICE).expect(409);

      expect(response.body.error).toEqual({ code: 'CATEGORY_HAS_TRANSACTIONS', message: expect.stringContaining('archive') });
      expect(repos.categories.rows).toHaveLength(1);
      expect(created.body).not.toHaveProperty('category_id');
      await send(app, 'patch', `/bank/accounts/${account.id}/transactions/${created.body.id}.json`, ALICE, { category_id: id }).expect(400);
    });
  });

  describe('caching', () => {
    it('marks the list user-scoped', async () => {
      const response = await send(app, 'get', path(), ALICE).expect(200);

      expect(response.headers['x-cache-allow']).toBe('true');
      expect(response.headers['cache-control']).toBe('private, no-store');
    });

    it('marks writes as never and invalidates the owner bank prefix', async () => {
      const response = await send(app, 'post', path(), ALICE, { name: 'Food', kind: 'expense' }).expect(201);

      expect(response.headers['x-skip-cache']).toBe('true');
      expect(response.headers['cache-control']).toBe('no-store');
      expect(response.headers['x-cache-invalidate']).toBe('/bank');
    });
  });
});
