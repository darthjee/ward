import type { INestApplication } from '@nestjs/common';
import {
  ALICE,
  ALICE_ORG,
  BOB,
  BOB_ORG,
  buildBankTestApp,
  createAccount,
  withoutTimestamp,
} from '../../support/bank/build-bank-test-app.js';
import { historyE2e } from '../../support/bank/history/history-e2e.js';
import type { InMemoryBankRepos } from '../../support/bank/in-memory/in-memory-bank-repos.js';
import { NOT_FOUND_CASES, ORG_MEMBERS, type OwnerFixtures, seedOrgRoles, UNIFORM_404 } from '../../support/bank/owner-matrix.js';

jest.mock('../../../src/bank/history/history.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-history.query.js'));
jest.mock('../../../src/bank/transactions/ledger.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/transactions/bill-link.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-bill-link.query.js'));
jest.mock('../../../src/bank/transactions/payment-generated.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-payment-generated.query.js'));
jest.mock('../../../src/bank/accounts/account-balances.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/reconciliations/reconciliation.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-reconciliation.query.js'));
jest.mock('../../../src/bank/provider-bills/provider-bills-summary.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-provider-bills-summary.query.js'));
jest.mock('../../../src/bank/transfers/transfer-counterpart.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-transfer-counterpart.query.js'));

// Who may read the history: any role of the owner; everything else is the uniform 404.

describe('investment history access (e2e)', () => {
  let app: INestApplication;
  let repos: InMemoryBankRepos;
  let fixtures: OwnerFixtures;

  const { investment, history } = historyE2e(() => app);

  beforeAll(async () => {
    const built = await buildBankTestApp();
    ({ app, repos } = built);
    seedOrgRoles(built.seedMembership);
    fixtures = {
      alicePersonal: await investment(null),
      aliceOrg: await investment(ALICE_ORG),
      bobPersonal: await investment(null, {}, BOB),
      bobOrg: await investment(BOB_ORG, {}, BOB),
    } as OwnerFixtures;
  }, 30_000);

  afterAll(async () => {
    await app.close();
  });

  it.each(Object.entries(ORG_MEMBERS))('lets an organization %s read', async (_role, user) => {
    await history(ALICE_ORG, fixtures.aliceOrg, '', user).expect(200);
  });

  it.each(NOT_FOUND_CASES)('answers the uniform 404 for $label', async ({ user, admin, orgId, accountId }) => {
    const response = await history(orgId, accountId(fixtures), '', user).set('x-test-admin', String(admin)).expect(404);

    expect(withoutTimestamp(response)).toEqual(UNIFORM_404);
  });

  it.each(['regular', 'debt', 'provider_expense', 'credit_card'])('answers the uniform 404 for a %s account', async (type) => {
    const { id } = await createAccount(app, ALICE, null);
    (repos.accounts.rows.find((row) => row.id === id) as { type: string }).type = type;

    const response = await history(null, id).expect(404);

    expect(withoutTimestamp(response)).toEqual(UNIFORM_404);
  });

  it('validates in order: membership, query, account, reversed range', async () => {
    await history(BOB_ORG, fixtures.bobOrg, '?page=1').expect(404);
    await history(null, fixtures.bobPersonal, '?page=1').expect(400);
    await history(null, 'abc', '?page=1').expect(400);
    await history(null, fixtures.bobPersonal, '?from=2026-02-01&to=2026-01-01').expect(404);
    await history(null, fixtures.alicePersonal, '?from=2026-02-01&to=2026-01-01').expect(400);
  });
});
