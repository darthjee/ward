import type { INestApplication } from '@nestjs/common';
import {
  ALICE,
  ALICE_ORG,
  base,
  BOB,
  BOB_ORG,
  buildBankTestApp,
  createAccount,
  NOT_FOUND_BODY,
  send,
  withoutTimestamp,
} from '../../support/bank/build-bank-test-app.js';
import type { InMemoryBankRepos } from '../../support/bank/in-memory/in-memory-bank-repos.js';
import { createOwnerFixtures, NOT_FOUND_CASES, ownerKeysIn, type OwnerFixtures } from '../../support/bank/owner-matrix.js';

jest.mock('../../../src/bank/transactions/ledger.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/accounts/account-balances.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/reconciliations/reconciliation.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-reconciliation.query.js'));
jest.mock('../../../src/bank/provider-bills/provider-bills-summary.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-provider-bills-summary.query.js'));
jest.mock('../../../src/bank/transfers/transfer-counterpart.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-transfer-counterpart.query.js'));

// Regular bank accounts: the owner context (Personal vs organization prefix), the absence of
// owner fields and the uniform 404 on every account route.

type Method = 'get' | 'post' | 'patch' | 'delete';

const ACCOUNT_ROUTES: Array<[string, Method, (prefix: string, id: number | string) => string, object?]> = [
  ['GET detail', 'get', (prefix, id) => `${prefix}/accounts/${id}.json`],
  ['PATCH', 'patch', (prefix, id) => `${prefix}/accounts/${id}.json`, { notes: 'x' }],
  ['DELETE', 'delete', (prefix, id) => `${prefix}/accounts/${id}.json`],
  ['POST archive', 'post', (prefix, id) => `${prefix}/accounts/${id}/archive.json`],
  ['POST unarchive', 'post', (prefix, id) => `${prefix}/accounts/${id}/unarchive.json`],
];

describe('bank account routes (e2e)', () => {
  let app: INestApplication;
  let repos: InMemoryBankRepos;

  beforeAll(async () => {
    ({ app, repos } = await buildBankTestApp());
  }, 30_000);

  afterAll(async () => {
    await app.close();
  });

  describe('owner context', () => {
    it('creates on the personal prefix for the user and on the organization prefix for the organization', async () => {
      const personal = await createAccount(app, ALICE, null, { name: 'Owner check' });
      const organization = await createAccount(app, ALICE, ALICE_ORG, { name: 'Owner check' });

      expect(repos.accounts.rows.find((row) => row.id === personal.id)).toMatchObject({ userId: 7, organizationId: null });
      expect(repos.accounts.rows.find((row) => row.id === organization.id)).toMatchObject({
        userId: null,
        organizationId: ALICE_ORG,
      });
    });

    it('never lists organization accounts on the personal list, nor personal ones on the organization list', async () => {
      const personal = await createAccount(app, ALICE, null);
      const organization = await createAccount(app, ALICE, ALICE_ORG);

      const personalList = await send(app, 'get', '/bank/accounts.json', ALICE).expect(200);
      const organizationList = await send(app, 'get', `/orgs/${ALICE_ORG}/bank/accounts.json`, ALICE).expect(200);
      const ids = (body: Array<{ id: number }>) => body.map((account) => account.id);

      expect(ids(personalList.body)).toContain(personal.id);
      expect(ids(personalList.body)).not.toContain(organization.id);
      expect(ids(organizationList.body)).toContain(organization.id);
      expect(ids(organizationList.body)).not.toContain(personal.id);
    });

    it('never shows another user\'s personal accounts, even to a global admin', async () => {
      const mine = await createAccount(app, ALICE, null);

      const bob = await send(app, 'get', '/bank/accounts.json', BOB).expect(200);
      const admin = await send(app, 'get', '/bank/accounts.json', '9', undefined, true).expect(200);

      expect(bob.body.map((account: { id: number }) => account.id)).not.toContain(mine.id);
      expect(admin.body).toEqual([]);
    });

    it('never returns owner fields', async () => {
      const created = await createAccount(app, ALICE, ALICE_ORG, { account_number: '1234-5' });
      const prefix = `/orgs/${ALICE_ORG}/bank/accounts`;
      const responses = [
        await send(app, 'get', `${prefix}.json`, ALICE),
        await send(app, 'get', `${prefix}/${created.id}.json`, ALICE),
        await send(app, 'patch', `${prefix}/${created.id}.json`, ALICE, { notes: 'n' }),
        await send(app, 'post', `${prefix}/${created.id}/archive.json`, ALICE),
        await send(app, 'post', `${prefix}/${created.id}/unarchive.json`, ALICE),
      ];

      expect(ownerKeysIn(created)).toEqual([]);
      responses.forEach((response) => {
        expect(response.status).toBe(200);
        expect(ownerKeysIn(response.body)).toEqual([]);
      });
    });

    describe('uniform 404', () => {
      let fixtures: OwnerFixtures;
      let reference: object;

      beforeAll(async () => {
        fixtures = await createOwnerFixtures(app);
        reference = withoutTimestamp(await send(app, 'get', '/bank/accounts/999999.json', ALICE).expect(404));
      });

      it('has the standard not-found body', () => {
        expect(reference).toEqual({ error: NOT_FOUND_BODY.error, statusCode: 404 });
      });

      describe.each(ACCOUNT_ROUTES)('%s', (_route, method, path, body) => {
        it.each(NOT_FOUND_CASES.map((matrixCase) => [matrixCase.label, matrixCase]))(
          'answers the identical 404 for %s',
          async (_label, { user, admin, orgId, accountId }) => {
            const response = await send(app, method, path(base(orgId), accountId(fixtures)), user, body, admin);

            expect(response.status).toBe(404);
            expect(withoutTimestamp(response)).toEqual(reference);
          },
        );
      });

      it('answers the identical 404 on the list for a non-member :orgId and a non-member global admin', async () => {
        const nonMember = await send(app, 'get', `/orgs/${BOB_ORG}/bank/accounts.json`, ALICE).expect(404);
        const admin = await send(app, 'get', `/orgs/${ALICE_ORG}/bank/accounts.json`, '9', undefined, true).expect(404);
        const create = await send(app, 'post', `/orgs/${BOB_ORG}/bank/accounts.json`, ALICE, { name: 'x' }).expect(404);

        [nonMember, admin, create].forEach((response) => expect(withoutTimestamp(response)).toEqual(reference));
      });

      it('changed nothing', () => {
        expect(repos.accounts.rows.map((row) => row.id)).toEqual(
          expect.arrayContaining([fixtures.alicePersonal, fixtures.aliceOrg, fixtures.bobPersonal, fixtures.bobOrg]),
        );
        expect(repos.accounts.rows.find((row) => row.id === fixtures.bobOrg)?.archivedAt).toBeNull();
      });
    });
  });
});
