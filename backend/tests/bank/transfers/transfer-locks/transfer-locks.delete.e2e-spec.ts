import type { INestApplication } from '@nestjs/common';
import { CONTEXTS } from '../../../support/bank/bank-e2e.js';
import { ALICE_ORG, buildBankTestApp, send, type BankTestApp } from '../../../support/bank/build-bank-test-app.js';
import type { InMemoryBankRepos } from '../../../support/bank/in-memory/in-memory-bank-repos.js';
import { ORG_MEMBERS, seedOrgRoles, UNIFORM_403 } from '../../../support/bank/owner-matrix.js';
import { SIDES, transferLockE2e } from '../../../support/bank/transfers/transfer-locks-e2e.js';

jest.mock('../../../../src/bank/transactions/ledger.query.js', () => jest.requireActual('../../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../../src/bank/transactions/bill-link.query.js', () => jest.requireActual('../../../support/bank/in-memory/in-memory-bill-link.query.js'));
jest.mock('../../../../src/bank/transactions/payment-generated.query.js', () => jest.requireActual('../../../support/bank/in-memory/in-memory-payment-generated.query.js'));
jest.mock('../../../../src/bank/accounts/account-balances.query.js', () => jest.requireActual('../../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../../src/bank/reconciliations/reconciliation.query.js', () => jest.requireActual('../../../support/bank/in-memory/in-memory-reconciliation.query.js'));
jest.mock('../../../../src/bank/provider-bills/provider-bills-summary.query.js', () => jest.requireActual('../../../support/bank/in-memory/in-memory-provider-bills-summary.query.js'));
jest.mock('../../../../src/bank/transfers/transfer-counterpart.query.js', () => jest.requireActual('../../../support/bank/in-memory/in-memory-transfer-counterpart.query.js'));

// The pair-aware `DELETE .../transactions/:id.json` of linked transfers, unlinked rows and the
// organization roles: the contract the frontend consumes. Each transfer moves 150.00 on 2026-01-10
// between two fresh accounts opened on 2026-01-01 with 1000.00. `PATCH` and the lock matrix live in
// `transfer-locks.e2e-spec.ts`.

describe('transfer locks (e2e)', () => {
  let app: INestApplication;
  let repos: InMemoryBankRepos;
  let seedMembership: BankTestApp['seedMembership'];

  beforeAll(async () => {
    ({ app, repos, seedMembership } = await buildBankTestApp());
    seedOrgRoles(seedMembership);
  }, 30_000);

  afterAll(async () => {
    await app.close();
  });

  describe.each(CONTEXTS)('in the %s context', (_context, orgId) => {
    const { api, patch, remove, ledger, balanceOf, transfer, transferOf } = transferLockE2e(() => app, () => repos, orgId);

    describe('DELETE', () => {
      it.each(SIDES)('from the %s side removes both rows and the transfer', async (side) => {
        const pair = await transfer();

        const response = await remove(pair[side]).expect(204);

        expect((await ledger(pair.source.accountId)).transactions).toEqual([]);
        expect((await ledger(pair.destination.accountId)).transactions).toEqual([]);
        expect(transferOf(pair.transferId)).toBeUndefined();
        expect(await balanceOf(pair.source.accountId)).toBe('1000.00');
        expect(await balanceOf(pair.destination.accountId)).toBe('1000.00');
        expect(response.headers['x-cache-invalidate']).toBe(api().base);
      });

      it('removes open-ticked sides with their ticks', async () => {
        const pair = await transfer({ source: 'ticked', destination: 'ticked' });

        await remove(pair.source).expect(204);

        const statement = await api().show(pair.destination.accountId, pair.destination.statement as number).expect(200);
        expect(statement.body).toMatchObject({ ticked_sum: '0.00', transaction_count: 0 });
      });

      it('answers 404 on the other side afterwards', async () => {
        const pair = await transfer();

        await remove(pair.source).expect(204);

        await remove(pair.destination).expect(404);
        await patch(pair.destination, { description: 'Tea' }).expect(404);
      });
    });

    describe('unlinked rows', () => {
      it('are edited (even flipping the sign) and deleted one at a time', async () => {
        const client = api();
        const { id: accountId } = await client.account();
        const leg = { accountId, id: await client.transaction(accountId, '2026-01-10', '10.00'), statement: null };
        const kept = await client.transaction(accountId, '2026-01-10', '5.00');

        const response = await patch(leg, { amount: '-12.00' }).expect(200);
        const zero = await patch(leg, { amount: '0' }).expect(400);
        await remove(leg).expect(204);

        expect(response.body).toMatchObject({ amount: '-12.00', transfer: null });
        expect(zero.body.error).toEqual({ code: 'BAD_REQUEST', message: 'amount must not be zero' });
        expect((await ledger(accountId)).transactions.map((row: { id: number }) => row.id)).toEqual([kept]);
      });
    });
  });

  describe('organization roles', () => {
    const { api: client, rowOf, transferOf } = transferLockE2e(() => app, () => repos, ALICE_ORG);

    it('lets a user edit a linked row, forbids their DELETE and lets an admin delete it', async () => {
      const source = await client().account();
      const destination = await client().account();
      const { transfer } = (await send(app, 'post', `${client().base}/accounts/${source.id}/transfers.json`, ORG_MEMBERS.user, {
        destination_account_id: destination.id, amount: '150.00', date: '2026-01-10',
      }).expect(201)).body;
      const path = `${client().base}/accounts/${source.id}/transactions/${transfer.source.id}.json`;

      const patched = await send(app, 'patch', path, ORG_MEMBERS.user, { amount: '-200.00' }).expect(200);
      const forbidden = await send(app, 'delete', path, ORG_MEMBERS.user).expect(403);

      expect(patched.body).toMatchObject({ amount: '-200.00', payment_generated: false });
      expect(forbidden.body).toMatchObject(UNIFORM_403);
      expect(rowOf(transfer.destination.id)?.amount).toBe(20000n);

      await send(app, 'delete', path, ORG_MEMBERS.admin).expect(204);

      expect(rowOf(transfer.source.id)).toBeUndefined();
      expect(rowOf(transfer.destination.id)).toBeUndefined();
      expect(transferOf(transfer.id)).toBeUndefined();
    });
  });
});
