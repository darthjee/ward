import type { INestApplication } from '@nestjs/common';
import { uniqueName } from '../../support/bank/bank-e2e.js';
import {
  ALICE,
  ALICE_ORG,
  BOB,
  BOB_ORG,
  buildBankTestApp,
  createAccount,
  NOT_FOUND_BODY,
  send,
  withoutTimestamp,
} from '../../support/bank/build-bank-test-app.js';
import type { InMemoryBankRepos } from '../../support/bank/in-memory/in-memory-bank-repos.js';
import { NOT_FOUND_CASES, type OwnerFixtures } from '../../support/bank/owner-matrix.js';
import { billPath, listPath, oneOff, providerBillsClient, recurring } from '../../support/bank/provider-bills/provider-bills-e2e.js';

jest.mock('../../../src/bank/transactions/ledger.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/accounts/account-balances.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/provider-bills/provider-bills-summary.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-provider-bills-summary.query.js'));

// `provider-bills` uniform 404 (docs/agents/specs/split-provider/api/provider-bills.md): other
// owners, non-provider accounts and archived providers.

describe('provider-bills - not found (e2e)', () => {
  let app: INestApplication;
  let repos: InMemoryBankRepos;
  const { provider, regular, post, archive } = providerBillsClient(() => ({ app, repos }));

  beforeAll(async () => {
    ({ app, repos } = await buildBankTestApp());
  }, 30_000);

  afterAll(async () => {
    await app.close();
  });

  describe('uniform 404', () => {
    let fixtures: OwnerFixtures;
    let bills: Record<keyof Omit<OwnerFixtures, 'transactions'>, number>;
    let providers: Record<keyof Omit<OwnerFixtures, 'transactions'>, number>;

    beforeAll(async () => {
      const make = async (user: string, orgId: number | null) => {
        const fee = await provider(orgId, {}, user);
        const created = await post(orgId, fee.id, oneOff('Fine'), user).expect(201);

        return { fee: fee.id, bill: created.body.id as number };
      };
      const [alicePersonal, aliceOrg, bobPersonal, bobOrg] = [
        await make(ALICE, null), await make(ALICE, ALICE_ORG), await make(BOB, null), await make(BOB, BOB_ORG),
      ];
      bills = { alicePersonal: alicePersonal.bill, aliceOrg: aliceOrg.bill, bobPersonal: bobPersonal.bill, bobOrg: bobOrg.bill };
      providers = { alicePersonal: alicePersonal.fee, aliceOrg: aliceOrg.fee, bobPersonal: bobPersonal.fee, bobOrg: bobOrg.fee };
      fixtures = { ...bills, transactions: {} } as unknown as OwnerFixtures;
    });

    it.each(NOT_FOUND_CASES)('answers the same 404 on every verb for $label', async ({ user, admin, orgId, accountId }) => {
      const id = accountId(fixtures);
      const providerId = accountId({ ...fixtures, ...providers } as OwnerFixtures);
      const responses = [
        await send(app, 'get', billPath(orgId, id), user, undefined, admin),
        await send(app, 'patch', billPath(orgId, id), user, { notes: 'x' }, admin),
        await send(app, 'delete', billPath(orgId, id), user, undefined, admin),
        await send(app, 'get', listPath(orgId, providerId), user, undefined, admin),
        await send(app, 'post', listPath(orgId, providerId), user, recurring('x'), admin),
      ];

      for (const response of responses) {
        expect(response.status).toBe(404);
        expect(withoutTimestamp(response)).toEqual({ error: NOT_FOUND_BODY.error, statusCode: 404 });
      }
    });

    it('answers 404 for a debt and a regular account', async () => {
      const debt = await createAccount(app, ALICE, null, { type: 'debt', name: uniqueName('Loan') });
      const checking = await regular(null);

      await send(app, 'get', listPath(null, debt.id), ALICE).expect(404);
      await send(app, 'post', listPath(null, checking.id), ALICE, recurring('x')).expect(404);
    });

    it('reads an archived-provider bill but rejects writes on it', async () => {
      const fee = await provider(null);
      const bill = (await post(null, fee.id, oneOff('Fine')).expect(201)).body;
      await archive(null, fee.id);

      const read = await send(app, 'get', billPath(null, bill.id), ALICE).expect(200);

      expect(read.body).toEqual(bill);
      await send(app, 'get', billPath(null, bill.id), BOB).expect(404);
      await send(app, 'get', billPath(BOB_ORG, bill.id), BOB).expect(404);
      await send(app, 'get', billPath(ALICE_ORG, bill.id), ALICE).expect(404);
      await send(app, 'patch', billPath(null, bill.id), ALICE, { notes: 'x' }).expect(404);
      await send(app, 'delete', billPath(null, bill.id), ALICE).expect(404);
    });
  });
});
