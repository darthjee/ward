import type { INestApplication } from '@nestjs/common';
import { CONTEXTS } from '../../../support/bank/bank-e2e.js';
import { buildBankTestApp, type BankTestApp } from '../../../support/bank/build-bank-test-app.js';
import type { InMemoryBankRepos } from '../../../support/bank/in-memory/in-memory-bank-repos.js';
import type { RowState } from '../../../support/bank/lock-states-e2e.js';
import { seedOrgRoles } from '../../../support/bank/owner-matrix.js';
import {
  CHANGED, COUNTERPART_CLEARED, errorBody, FLIPPED, MIRRORED, OTHER, type SideName, SIDES, transferLockE2e,
} from '../../../support/bank/transfers/transfer-locks-e2e.js';

jest.mock('../../../../src/bank/transactions/ledger.query.js', () => jest.requireActual('../../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../../src/bank/transactions/bill-link.query.js', () => jest.requireActual('../../../support/bank/in-memory/in-memory-bill-link.query.js'));
jest.mock('../../../../src/bank/transactions/payment-generated.query.js', () => jest.requireActual('../../../support/bank/in-memory/in-memory-payment-generated.query.js'));
jest.mock('../../../../src/bank/accounts/account-balances.query.js', () => jest.requireActual('../../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../../src/bank/reconciliations/reconciliation.query.js', () => jest.requireActual('../../../support/bank/in-memory/in-memory-reconciliation.query.js'));
jest.mock('../../../../src/bank/provider-bills/provider-bills-summary.query.js', () => jest.requireActual('../../../support/bank/in-memory/in-memory-provider-bills-summary.query.js'));
jest.mock('../../../../src/bank/transfers/transfer-counterpart.query.js', () => jest.requireActual('../../../support/bank/in-memory/in-memory-transfer-counterpart.query.js'));

// The pair-aware `PATCH` and `DELETE .../transactions/:id.json` of linked transfers: the contract
// the frontend consumes (response shape, status and error codes). Each transfer moves 150.00 on
// 2026-01-10 between two fresh accounts opened on 2026-01-01 with 1000.00. `DELETE`, unlinked rows
// and organization roles live in `transfer-locks.delete.e2e-spec.ts`.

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
    const { api, patch, remove, balanceOf, transfer, expectUntouched, rowOf } =
      transferLockE2e(() => app, () => repos, orgId);

    describe('PATCH', () => {
      it.each(SIDES)('mirrors an amount sent to the %s side, on both balances', async (side) => {
        const pair = await transfer();

        const response = await patch(pair[side], { amount: CHANGED[side] }).expect(200);

        expect(response.body.amount).toBe(CHANGED[side]);
        expect([rowOf(pair[side].id)?.amount, rowOf(pair[OTHER[side]].id)?.amount]).toEqual(MIRRORED[side]);
        expect(await balanceOf(pair.source.accountId)).toBe('800.00');
        expect(await balanceOf(pair.destination.accountId)).toBe('1200.00');
        expect(response.headers['x-cache-invalidate']).toBe(api().base);
      });

      it('answers the transfer field in the exact shape the frontend consumes', async () => {
        const pair = await transfer();

        const response = await patch(pair.source, { amount: '-200.00' }).expect(200);

        expect(response.body.transfer).toStrictEqual({
          id: pair.transferId,
          schedule_id: null,
          counterpart: {
            transaction_id: pair.destination.id,
            account_id: pair.destination.accountId,
            account_name: expect.any(String),
            account_type: 'regular',
            account_archived: false,
            cleared: false,
          },
        });
      });

      it.each<[string, object]>([
        ['date', { date: '2026-01-12' }],
        ['description', { description: 'Mine' }],
        ['notes', { notes: 'mine' }],
      ])('changes the %s of the addressed side only', async (_label, body) => {
        const pair = await transfer();
        const other = { ...rowOf(pair.destination.id) };

        await patch(pair.source, body).expect(200);

        expect(rowOf(pair.source.id)).toMatchObject(body);
        expect(rowOf(pair.destination.id)).toMatchObject({ date: other.date, description: other.description, notes: other.notes });
      });

      it.each(SIDES)('answers 400 TRANSFER_DIRECTION_FIXED to a sign flip on the %s side', async (side) => {
        const pair = await transfer({ [side]: 'cleared' });

        const response = await patch(pair[side], { amount: FLIPPED[side] }).expect(400);

        expect(response.body).toEqual(errorBody('TRANSFER_DIRECTION_FIXED', 400, expect.stringContaining('direction')));
        expectUntouched(pair);
      });

      it('answers 400 VALIDATION_FAILED to a zero amount', async () => {
        const pair = await transfer();

        const response = await patch(pair.source, { amount: '0.00' }).expect(400);

        expect(response.body).toEqual(errorBody('VALIDATION_FAILED', 400, 'amount of a transfer must not be zero'));
        expectUntouched(pair);
      });

      it('rejects a transfer_id in the body', async () => {
        const pair = await transfer();

        await patch(pair.source, { transfer_id: null }).expect(400);

        expect(rowOf(pair.source.id)?.transferId).toBe(pair.transferId);
      });
    });

    describe('the lock matrix', () => {
      it.each<[string, Partial<Record<SideName, RowState>>, SideName, string]>([
        ['the addressed side ticked and the other cleared', { source: 'ticked', destination: 'cleared' }, 'source', 'TRANSFER_COUNTERPART_CLEARED'],
        ['the addressed side cleared and the other ticked', { source: 'ticked', destination: 'cleared' }, 'destination', 'TRANSACTION_CLEARED'],
        ['both sides cleared', { source: 'cleared', destination: 'cleared' }, 'source', 'TRANSACTION_CLEARED'],
        ['only the counterpart cleared', { destination: 'cleared' }, 'source', 'TRANSFER_COUNTERPART_CLEARED'],
      ])('answers 409 to a mirrored amount and to a DELETE with %s', async (_label, states, side, code) => {
        const pair = await transfer(states);

        const patched = await patch(pair[side], { amount: CHANGED[side] }).expect(409);
        const deleted = await remove(pair[side]).expect(409);

        expect(patched.body.error.code).toBe(code);
        expect(deleted.body.error.code).toBe(code);
        expectUntouched(pair);
      });

      it('answers TRANSFER_COUNTERPART_CLEARED with fixed text', async () => {
        const pair = await transfer({ destination: 'cleared' });

        expect((await patch(pair.source, { amount: '-200.00' }).expect(409)).body).toEqual(COUNTERPART_CLEARED);
        expect((await remove(pair.source).expect(409)).body).toEqual(COUNTERPART_CLEARED);
      });

      it('accepts an unchanged amount, a description and notes on a cleared pair', async () => {
        const pair = await transfer({ source: 'cleared', destination: 'cleared' });

        const response = await patch(pair.source, { amount: '-150', date: '2026-01-10', description: 'Tea', notes: 'n' }).expect(200);

        expect(response.body).toMatchObject({ description: 'Tea', transfer: { counterpart: { cleared: true } } });
        expectUntouched(pair);
      });

      it('unticks only the side whose date leaves its statement', async () => {
        const pair = await transfer({ source: 'ticked', destination: 'ticked' });

        const response = await patch(pair.source, { date: '2026-02-05' }).expect(200);

        expect(response.body.reconciliation).toBeNull();
        expect(rowOf(pair.source.id)?.reconciliationId).toBeNull();
        expect(rowOf(pair.destination.id)).toMatchObject({ reconciliationId: pair.destination.statement, date: '2026-01-10' });
      });

      it('answers ACCOUNT_ARCHIVED for an archived counterpart on a mirrored amount and a DELETE, not on a description', async () => {
        const pair = await transfer();
        await api().archive(pair.destination.accountId);

        const patched = await patch(pair.source, { amount: '-200.00' }).expect(409);
        const deleted = await remove(pair.source).expect(409);
        const described = await patch(pair.source, { description: 'Tea' }).expect(200);

        expect(patched.body.error.code).toBe('ACCOUNT_ARCHIVED');
        expect(deleted.body.error.code).toBe('ACCOUNT_ARCHIVED');
        expect(described.body.transfer.counterpart.account_archived).toBe(true);
        expectUntouched(pair);
      });
    });
  });
});
