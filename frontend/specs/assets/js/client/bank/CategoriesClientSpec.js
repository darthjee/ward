import CategoriesClient, { CATEGORY_FIELDS } from '../../../../../assets/js/client/bank/CategoriesClient.js';
import { fetchSequence } from '../../../../support/fetchSequence.js';

const CONTEXTS = [
  ['Personal', { kind: 'personal' }, ''],
  ['an organization', { kind: 'organization', orgId: 5 }, '/orgs/5'],
];

const BODY = { name: 'Food', kind: 'expense' };

describe('CategoriesClient', () => {
  let originalFetch;

  beforeEach(() => {
    originalFetch = globalThis.fetch;
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  function stub(json = {}, status = 200) {
    globalThis.fetch = fetchSequence([{ ok: true, status, json }]);
  }

  function lastCall() {
    const [path, options] = globalThis.fetch.calls.mostRecent().args;

    return { path, method: options.method, body: options.body ? JSON.parse(options.body) : undefined };
  }

  it('whitelists name and kind', () => {
    expect(CATEGORY_FIELDS).toEqual(['name', 'kind']);
  });

  CONTEXTS.forEach(([label, context, prefix]) => {
    describe(`in ${label}`, () => {
      const base = `${prefix}/bank/categories`;

      it('lists the active categories by default', async () => {
        stub([{ id: 1 }]);

        expect(await CategoriesClient.listCategories(context)).toEqual([{ id: 1 }]);
        expect(lastCall()).toEqual({ path: `${base}.json?archived=false`, method: 'GET', body: undefined });
      });

      it('lists with the archived categories', async () => {
        stub([]);
        await CategoriesClient.listCategories(context, { archived: true });

        expect(lastCall().path).toBe(`${base}.json?archived=true`);
      });

      it('creates a category with only name and kind', async () => {
        stub({ id: 7 }, 201);
        await CategoriesClient.createCategory(context, { ...BODY, user_id: 9 });

        expect(lastCall()).toEqual({ path: `${base}.json`, method: 'POST', body: BODY });
      });

      it('updates only the given fields', async () => {
        stub({ id: 7 });
        await CategoriesClient.updateCategory(context, 7, { name: 'Rent', archived_at: null });

        expect(lastCall()).toEqual({ path: `${base}/7.json`, method: 'PATCH', body: { name: 'Rent' } });
      });

      it('archives and unarchives', async () => {
        stub({ id: 7 });
        await CategoriesClient.archiveCategory(context, 7);

        expect(lastCall()).toEqual(jasmine.objectContaining({ path: `${base}/7/archive.json`, method: 'POST' }));

        stub({ id: 7 });
        await CategoriesClient.unarchiveCategory(context, 7);

        expect(lastCall()).toEqual(jasmine.objectContaining({ path: `${base}/7/unarchive.json`, method: 'POST' }));
      });

      it('deletes a category', async () => {
        stub({}, 204);
        await CategoriesClient.deleteCategory(context, 7);

        expect(lastCall()).toEqual({ path: `${base}/7.json`, method: 'DELETE', body: undefined });
      });
    });
  });
});
