import type { INestApplication } from '@nestjs/common';
import { OrgRole } from '../../../src/core/owner/org-role.js';
import { ALICE_ORG, base, buildBankTestApp, send, withoutTimestamp } from '../../support/bank/build-bank-test-app.js';
import type { InMemoryBankRepos } from '../../support/bank/in-memory/in-memory-bank-repos.js';
import {
  createOwnerFixtures,
  NOT_FOUND_CASES,
  ORG_MEMBERS,
  seedOrgRoles,
  UNIFORM_404,
  type OwnerFixtures,
} from '../../support/bank/owner-matrix.js';
import { errorBody, transferE2e } from '../../support/bank/transfers/transfers-e2e.js';

jest.mock('../../../src/bank/transactions/ledger.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/transactions/bill-link.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-bill-link.query.js'));
jest.mock('../../../src/bank/transactions/payment-generated.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-payment-generated.query.js'));
jest.mock('../../../src/bank/accounts/account-balances.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/reconciliations/reconciliation.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-reconciliation.query.js'));
jest.mock('../../../src/bank/provider-bills/provider-bills-summary.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-provider-bills-summary.query.js'));
jest.mock('../../../src/bank/transfers/transfer-counterpart.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-transfer-counterpart.query.js'));

// `POST .../accounts/:id/transfers.json`: the owner matrix. The happy path lives in
// `transfers.e2e-spec.ts`.

describe('bank transfer routes (e2e)', () => {
  let app: INestApplication;
  let repos: InMemoryBankRepos;
  let seedMembership: Awaited<ReturnType<typeof buildBankTestApp>>['seedMembership'];

  const { transfersPath, account, post, body, written } = transferE2e(() => app, () => repos);

  beforeAll(async () => {
    ({ app, repos, seedMembership } = await buildBankTestApp());
    seedOrgRoles(seedMembership);
  }, 30_000);

  afterAll(async () => {
    await app.close();
  });

  describe('owner matrix', () => {
    let fixtures: OwnerFixtures;

    beforeAll(async () => {
      fixtures = await createOwnerFixtures(app);
    });

    it.each(NOT_FOUND_CASES)('answers the uniform 404 for $label', async ({ user, admin, orgId, accountId }) => {
      const before = written();

      const response = await send(app, 'post', transfersPath(orgId, accountId(fixtures)), user, body(fixtures.alicePersonal), admin);

      expect(response.status).toBe(404);
      expect(withoutTimestamp(response)).toEqual(UNIFORM_404);
      expect(response.headers['x-cache-invalidate']).toBeUndefined();
      expect(written()).toEqual(before);
    });

    it('answers 404 before validating the body', async () => {
      await post(null, fixtures.bobPersonal, body(fixtures.alicePersonal, { amount: '0' })).expect(404);
    });

    it('answers 422 for a destination of another owner', async () => {
      const response = await post(ALICE_ORG, fixtures.aliceOrg, body(fixtures.bobOrg)).expect(422);

      expect(withoutTimestamp(response)).toEqual(errorBody('ACCOUNT_NOT_FOUND', 422));
    });

    it('lets an organization member with the user role create a transfer', async () => {
      const destination = await account(ALICE_ORG);

      const response = await post(ALICE_ORG, fixtures.aliceOrg, body(destination.id), ORG_MEMBERS[OrgRole.USER]).expect(201);

      expect(response.headers['x-cache-invalidate']).toBe(base(ALICE_ORG));
    });
  });
});
