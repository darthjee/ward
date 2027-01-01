import type { INestApplication } from '@nestjs/common';
import { todayUtc } from '../../../src/bank/ledger-date.js';
import { addDays } from '../../../src/bank/occurrence-generator.js';
import { CONTEXTS, uniqueName } from '../../support/bank/bank-e2e.js';
import { ALICE, base, buildBankTestApp, send } from '../../support/bank/build-bank-test-app.js';
import type { InMemoryBankRepos } from '../../support/bank/in-memory/in-memory-bank-repos.js';
import { TransferCounterpartQuery } from '../../support/bank/in-memory/in-memory-transfer-counterpart.query.js';
import { ownerKeysIn, seedOrgRoles } from '../../support/bank/owner-matrix.js';
import { type TransferAccount, transferE2e } from '../../support/bank/transfers/transfers-e2e.js';

jest.mock('../../../src/bank/transactions/ledger.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/transactions/bill-link.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-bill-link.query.js'));
jest.mock('../../../src/bank/transactions/payment-generated.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-payment-generated.query.js'));
jest.mock('../../../src/bank/accounts/account-balances.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/reconciliations/reconciliation.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-reconciliation.query.js'));
jest.mock('../../../src/bank/provider-bills/provider-bills-summary.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-provider-bills-summary.query.js'));
jest.mock('../../../src/bank/transfers/transfer-counterpart.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-transfer-counterpart.query.js'));

// `POST .../accounts/:id/transfers.json`: the happy path. The rejections live in
// `transfers.rejections.e2e-spec.ts`, the owner matrix in `transfers.owner-matrix.e2e-spec.ts`.

describe('bank transfer routes (e2e)', () => {
  let app: INestApplication;
  let repos: InMemoryBankRepos;
  let seedMembership: Awaited<ReturnType<typeof buildBankTestApp>>['seedMembership'];

  const { account, post, ledger, body } = transferE2e(() => app, () => repos);

  beforeAll(async () => {
    ({ app, repos, seedMembership } = await buildBankTestApp());
    seedOrgRoles(seedMembership);
  }, 30_000);

  afterAll(async () => {
    await app.close();
  });

  describe.each(CONTEXTS)('%s', (_context, orgId) => {
    it('creates both sides, each pointing at the other, and refreshes the owner prefix', async () => {
      const source = await account(orgId, { name: uniqueName('Checking') });
      const destination = await account(orgId, { name: uniqueName('Broker'), type: 'investment' });

      const response = await post(orgId, source.id, body(destination.id, { description: '  Top-up  ', notes: 'n' })).expect(201);

      const { id, source: out, destination: into } = response.body.transfer;
      const side = (amount: string, transactionId: number, other: TransferAccount) => ({
        id: transactionId,
        date: '2026-01-10',
        amount,
        description: 'Top-up',
        notes: 'n',
        category_id: null,
        payment_generated: false,
        bill: null,
        reconciliation: null,
        transfer: {
          id,
          schedule_id: null,
          counterpart: {
            transaction_id: transactionId === out.id ? into.id : out.id,
            account_id: other.id,
            account_name: other.name,
            account_type: other.type,
            account_archived: false,
            cleared: false,
          },
        },
        created_at: expect.any(String),
        updated_at: expect.any(String),
      });
      expect(out).toEqual(side('-150.00', out.id, destination));
      expect(into).toEqual({ ...side('150.00', into.id, source), classification: 'application' });
      expect(response.headers['x-skip-cache']).toBe('true');
      expect(response.headers['x-cache-invalidate']).toBe(base(orgId));
      expect(ownerKeysIn(response.body)).toEqual([]);
    });

    it('shows the linked rows on both ledgers, with one counterpart lookup per page', async () => {
      const source = await account(orgId);
      const destination = await account(orgId, { type: 'debt' });
      const { transfer } = (await post(orgId, source.id, body(destination.id)).expect(201)).body;
      await post(orgId, source.id, body(destination.id, { amount: '1' })).expect(201);
      const lookups = TransferCounterpartQuery.calls;

      const sourceLedger = await ledger(orgId, source.id);

      expect(TransferCounterpartQuery.calls).toBe(lookups + 1);
      const destinationLedger = await ledger(orgId, destination.id);
      const rowOf = (read: { transactions: Array<{ id: number }> }, id: number) => read.transactions.find((row) => row.id === id);
      expect(rowOf(sourceLedger, transfer.source.id)).toMatchObject({
        amount: '-150.00', payment_generated: false, transfer: transfer.source.transfer,
      });
      expect(rowOf(destinationLedger, transfer.destination.id)).toMatchObject({
        amount: '150.00', payment_generated: false, transfer: transfer.destination.transfer,
      });
      expect(JSON.stringify(sourceLedger)).not.toMatch(/transfer_id|transferId/);
    });

    it('resolves the counterpart on a PATCH, and a DELETE of one side removes both', async () => {
      const source = await account(orgId);
      const destination = await account(orgId);
      const { transfer } = (await post(orgId, source.id, body(destination.id)).expect(201)).body;
      const transactionPath = (accountId: number, id: number) => `${base(orgId)}/accounts/${accountId}/transactions/${id}.json`;

      const patched = await send(app, 'patch', transactionPath(source.id, transfer.source.id), ALICE, { notes: 'x' }).expect(200);

      expect(patched.body.transfer).toEqual(transfer.source.transfer);

      await send(app, 'delete', transactionPath(destination.id, transfer.destination.id), ALICE).expect(204);

      expect((await ledger(orgId, source.id)).transactions).toEqual([]);
      expect((await ledger(orgId, destination.id)).transactions).toEqual([]);
      expect(repos.transfers.rows.map((row) => row.id)).not.toContain(transfer.id);
    });

    it('uses the default texts for a blank description, and stores blank notes as null', async () => {
      const source = await account(orgId, { name: uniqueName('Checking') });
      const destination = await account(orgId, { name: uniqueName('Savings') });

      const response = await post(orgId, source.id, body(destination.id, { description: '   ', notes: '  ' })).expect(201);

      expect(response.body.transfer.source).toMatchObject({ description: `Transfer to ${destination.name}`, notes: null });
      expect(response.body.transfer.destination).toMatchObject({ description: `Transfer from ${source.name}`, notes: null });
    });

    it('accepts a date of UTC today + 1', async () => {
      const source = await account(orgId);
      const destination = await account(orgId);

      await post(orgId, source.id, body(destination.id, { date: addDays(todayUtc(new Date()), 1) })).expect(201);
    });
  });
});
