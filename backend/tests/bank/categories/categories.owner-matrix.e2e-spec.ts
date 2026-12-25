import type { INestApplication } from '@nestjs/common';
import { ADMIN, ALICE, ALICE_ORG, base, BOB, BOB_ORG, buildBankTestApp, send, withoutTimestamp } from '../../support/bank/build-bank-test-app.js';
import { createCategory } from '../../support/bank/categories/categories-e2e.js';
import type { InMemoryBankRepos } from '../../support/bank/in-memory/in-memory-bank-repos.js';
import { ORG_MEMBERS, ownerKeysIn, seedOrgRoles, UNIFORM_404 } from '../../support/bank/owner-matrix.js';

// The owner context of the category routes: the uniform 404, no owner fields, reads for every
// role. The write-role matrix is in `org-roles.e2e-spec.ts`.

type Method = 'post' | 'patch' | 'delete';
type Ids = Record<'alicePersonal' | 'aliceOrg' | 'bobPersonal' | 'bobOrg', number>;

const ROUTES: Array<[string, Method, string, object?]> = [
  ['PATCH', 'patch', '', { name: 'x' }],
  ['DELETE', 'delete', ''],
  ['POST archive', 'post', '/archive'],
  ['POST unarchive', 'post', '/unarchive'],
];

const CASES: Array<[string, string, boolean, number | null, (ids: Ids) => number | string]> = [
  ['an unknown id', ALICE, false, null, () => 999999],
  ['a malformed id', ALICE, false, null, () => 'abc'],
  ['another user\'s category', ALICE, false, null, (ids) => ids.bobPersonal],
  ['an organization category on a personal route', ALICE, false, null, (ids) => ids.aliceOrg],
  ['a personal category on an organization route', ALICE, false, ALICE_ORG, (ids) => ids.alicePersonal],
  ['another organization\'s category', ALICE, false, ALICE_ORG, (ids) => ids.bobOrg],
  ['a non-member :orgId', ALICE, false, BOB_ORG, (ids) => ids.bobOrg],
  ['a global admin on another user\'s category', ADMIN, true, null, (ids) => ids.alicePersonal],
  ['a global admin who is not a member', ADMIN, true, ALICE_ORG, (ids) => ids.aliceOrg],
];

describe('bank category routes, owner context (e2e)', () => {
  let app: INestApplication;
  let repos: InMemoryBankRepos;
  let ids: Ids;

  beforeAll(async () => {
    let seedMembership: Parameters<typeof seedOrgRoles>[0];
    ({ app, repos, seedMembership } = await buildBankTestApp());
    seedOrgRoles(seedMembership);
    ids = {
      alicePersonal: (await createCategory(app, ALICE, null)).id,
      aliceOrg: (await createCategory(app, ALICE, ALICE_ORG)).id,
      bobPersonal: (await createCategory(app, BOB, null)).id,
      bobOrg: (await createCategory(app, BOB, BOB_ORG)).id,
    };
  }, 30_000);

  afterAll(async () => {
    await app.close();
  });

  describe.each(ROUTES)('%s', (_route, method, suffix, body) => {
    it.each(CASES)('answers the uniform 404 for %s', async (_label, user, admin, orgId, id) => {
      const response = await send(app, method, `${base(orgId)}/categories/${id(ids)}${suffix}.json`, user, body, admin);

      expect(response.status).toBe(404);
      expect(withoutTimestamp(response)).toEqual(UNIFORM_404);
    });
  });

  it('changed nothing', () => {
    expect(repos.categories.rows).toHaveLength(4);
    expect(repos.categories.rows.every((row) => row.archivedAt === null && row.name !== 'x')).toBe(true);
  });

  it('lists only the categories of the route\'s owner, without owner fields', async () => {
    const personal = await send(app, 'get', '/bank/categories.json', ALICE).expect(200);
    const organization = await send(app, 'get', `/orgs/${ALICE_ORG}/bank/categories.json`, ALICE).expect(200);

    expect(personal.body.map((category: { id: number }) => category.id)).toEqual([ids.alicePersonal]);
    expect(organization.body.map((category: { id: number }) => category.id)).toEqual([ids.aliceOrg]);
    expect(ownerKeysIn([personal.body, organization.body])).toEqual([]);
  });

  it.each(Object.entries(ORG_MEMBERS))('lets an organization %s read the list', async (_role, user) => {
    await send(app, 'get', `/orgs/${ALICE_ORG}/bank/categories.json`, user).expect(200);
  });

  it('answers the uniform 404 to a non-member on the list and on create', async () => {
    const list = await send(app, 'get', `/orgs/${BOB_ORG}/bank/categories.json`, ALICE).expect(404);
    const create = await send(app, 'post', `/orgs/${BOB_ORG}/bank/categories.json`, ALICE, { name: 'x', kind: 'income' }).expect(404);

    [list, create].forEach((response) => expect(withoutTimestamp(response)).toEqual(UNIFORM_404));
  });
});
