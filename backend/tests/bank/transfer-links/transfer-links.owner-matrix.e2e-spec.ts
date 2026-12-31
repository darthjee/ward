import type { INestApplication } from '@nestjs/common';
import { OrgRole } from '../../../src/core/owner/org-role.js';
import { ALICE, ALICE_ORG, base, BOB, buildBankTestApp, send, withoutTimestamp } from '../../support/bank/build-bank-test-app.js';
import type { InMemoryBankRepos } from '../../support/bank/in-memory/in-memory-bank-repos.js';
import {
  createOwnerFixtures,
  NOT_FOUND_CASES,
  ORG_MEMBERS,
  seedOrgRoles,
  UNIFORM_403,
  UNIFORM_404,
  type OwnerFixtures,
} from '../../support/bank/owner-matrix.js';
import { linkPath, transactionPath, transferLinkE2e } from '../../support/bank/transfer-links/transfer-links-e2e.js';

jest.mock('../../../src/bank/transactions/ledger.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/transactions/bill-link.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-bill-link.query.js'));
jest.mock('../../../src/bank/transactions/payment-generated.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-payment-generated.query.js'));
jest.mock('../../../src/bank/accounts/account-balances.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/reconciliations/reconciliation.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-reconciliation.query.js'));
jest.mock('../../../src/bank/provider-bills/provider-bills-summary.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-provider-bills-summary.query.js'));
jest.mock('../../../src/bank/transfers/transfer-counterpart.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-transfer-counterpart.query.js'));

// `POST` / `DELETE .../transactions/:id/transfer.json`: the owner matrix. The happy path lives in
// `transfer-links.e2e-spec.ts`.

describe('bank transfer link routes (e2e)', () => {
  let app: INestApplication;
  let repos: InMemoryBankRepos;
  let seedMembership: Awaited<ReturnType<typeof buildBankTestApp>>['seedMembership'];

  const { account, row, link, unlink, written } = transferLinkE2e(() => app, () => repos);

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
      const id = fixtures.transactions.alicePersonal;
      const path = linkPath(orgId, accountId(fixtures), id);

      const linked = await send(app, 'post', path, user, { counterpart_transaction_id: id }, admin);
      const unlinked = await send(app, 'delete', path, user, undefined, admin);

      for (const response of [linked, unlinked]) {
        expect(response.status).toBe(404);
        expect(withoutTimestamp(response)).toEqual(UNIFORM_404);
        expect(response.headers['x-cache-invalidate']).toBeUndefined();
      }
      expect(written()).toEqual(before);
    });

    // The strict body pipe runs before the handler resolves the owner (the existing pipe-first
    // behaviour): a malformed body never reaches an owner lookup, so it reveals nothing.
    it('rejects a malformed body with 400 before any owner lookup, writing nothing', async () => {
      const before = written();
      const path = linkPath(null, fixtures.bobPersonal, fixtures.transactions.bobPersonal);

      const response = await send(app, 'post', path, ALICE, {}).expect(400);

      expect(response.body.error.code).toBe('VALIDATION_FAILED');
      expect(written()).toEqual(before);
    });

    it('answers the same 422 for another owner\'s counterpart as for a missing one', async () => {
      const crossOwner = await link(ALICE_ORG, fixtures.aliceOrg, fixtures.transactions.aliceOrg, fixtures.transactions.bobOrg).expect(422);
      const personal = await link(ALICE_ORG, fixtures.aliceOrg, fixtures.transactions.aliceOrg, fixtures.transactions.alicePersonal).expect(422);
      const missing = await link(ALICE_ORG, fixtures.aliceOrg, fixtures.transactions.aliceOrg, 999999).expect(422);

      expect(withoutTimestamp(crossOwner)).toEqual(withoutTimestamp(missing));
      expect(withoutTimestamp(personal)).toEqual(withoutTimestamp(missing));
      expect(withoutTimestamp(missing)).toEqual({ error: { code: 'TRANSACTION_NOT_FOUND', message: 'transaction not found' }, statusCode: 422 });
    });

    it('lets an organization user link and unlink, but deleting a linked row still needs admin', async () => {
      const user = ORG_MEMBERS[OrgRole.USER];
      const source = await account(ALICE_ORG);
      const destination = await account(ALICE_ORG);
      const out = await row(ALICE_ORG, source.id, '-5.00', user);
      const into = await row(ALICE_ORG, destination.id, '5.00', user);

      const linked = await link(ALICE_ORG, source.id, out, into, user).expect(201);
      expect(linked.headers['x-cache-invalidate']).toBe(base(ALICE_ORG));

      const deleted = await send(app, 'delete', transactionPath(ALICE_ORG, source.id, out), user).expect(403);
      expect(withoutTimestamp(deleted)).toEqual(UNIFORM_403);

      await unlink(ALICE_ORG, source.id, out, user).expect(204);
    });

    it('never links rows of two different owners', async () => {
      const bobs = await account(null, {}, BOB);
      const bobRow = await row(null, bobs.id, '1.00', BOB);

      await link(null, bobs.id, bobRow, fixtures.transactions.alicePersonal, BOB).expect(422);
    });
  });
});
