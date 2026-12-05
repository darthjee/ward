import type { INestApplication } from '@nestjs/common';
import { ALICE, ALICE_ORG, buildBankTestApp, send, type BankTestApp } from './support/build-bank-test-app.js';
import type { InMemoryBankRepos } from './support/in-memory-bank-repos.js';
import { ORG_MEMBERS, seedOrgRoles, UNIFORM_403 } from './support/owner-matrix.js';
import { CONTEXTS } from './support/bank-e2e.js';
import { reconciliationClient, type ReconciliationClient } from './support/reconciliation-e2e.js';

jest.mock('../ledger.query.js', () => jest.requireActual('./support/in-memory-ledger.query.js'));
jest.mock('../payment-generated.query.js', () => jest.requireActual('./support/in-memory-payment-generated.query.js'));
jest.mock('../account-balances.query.js', () => jest.requireActual('./support/in-memory-ledger.query.js'));
jest.mock('../reconciliation.query.js', () => jest.requireActual('./support/in-memory-reconciliation.query.js'));
jest.mock('../provider-bills-summary.query.js', () => jest.requireActual('./support/in-memory-provider-bills-summary.query.js'));
jest.mock('../transfer-counterpart.query.js', () => jest.requireActual('./support/in-memory-transfer-counterpart.query.js'));

// The pair-aware `PATCH` and `DELETE .../transactions/:id.json` of linked transfers: the contract
// the frontend consumes (response shape, status and error codes). Each transfer moves 150.00 on
// 2026-01-10 between two fresh accounts opened on 2026-01-01 with 1000.00.

type SideName = 'source' | 'destination';
type State = 'uncleared' | 'ticked' | 'cleared';

interface Leg {
  accountId: number;
  id: number;
  /** The statement the leg is ticked on, if any. */
  statement: number | null;
}

type Pair = Record<SideName, Leg> & { transferId: number };

const STATEMENT_DATE = '2026-01-31';
// Each side's statement balance once its leg is ticked, and the signed amount of the leg.
const BALANCES: Record<SideName, string> = { source: '850.00', destination: '1150.00' };
const FLIPPED: Record<SideName, string> = { source: '150.00', destination: '-150.00' };
const CHANGED: Record<SideName, string> = { source: '-200.00', destination: '200.00' };
const MIRRORED: Record<SideName, [bigint, bigint]> = { source: [-20000n, 20000n], destination: [20000n, -20000n] };
const OTHER: Record<SideName, SideName> = { source: 'destination', destination: 'source' };
const SIDES: SideName[] = ['source', 'destination'];

const errorBody = (code: string, statusCode: number, message: unknown = expect.any(String)) => ({
  error: { code, message }, statusCode, timestamp: expect.any(String),
});
const COUNTERPART_CLEARED = errorBody(
  'TRANSFER_COUNTERPART_CLEARED', 409, 'The other side of this transfer is cleared — undo its statement first.',
);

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

  const rowOf = (id: number) => repos.transactions.rows.find((row) => row.id === id);
  const transferOf = (id: number) => repos.transfers.rows.find((row) => row.id === id);

  describe.each(CONTEXTS)('in the %s context', (_context, orgId) => {
    const api = (): ReconciliationClient => reconciliationClient(app, orgId);
    const accountPath = (accountId: number): string => `${api().base}/accounts/${accountId}`;
    const path = (leg: Leg): string => `${accountPath(leg.accountId)}/transactions/${leg.id}.json`;
    const patch = (leg: Leg, body: object, user = ALICE) => send(app, 'patch', path(leg), user, body);
    const remove = (leg: Leg, user = ALICE) => send(app, 'delete', path(leg), user);
    const ledger = async (accountId: number) =>
      (await send(app, 'get', `${accountPath(accountId)}/transactions.json`, ALICE).expect(200)).body;
    const balanceOf = async (accountId: number): Promise<string> =>
      (await send(app, 'get', `${accountPath(accountId)}.json`, ALICE).expect(200)).body.balance;

    async function transfer(states: Partial<Record<SideName, State>> = {}): Promise<Pair> {
      const client = api();
      const source = await client.account();
      const destination = await client.account();
      const created = (await send(app, 'post', `${accountPath(source.id)}/transfers.json`, ALICE, {
        destination_account_id: destination.id, amount: '150.00', date: '2026-01-10',
      }).expect(201)).body.transfer;
      const pair: Pair = {
        transferId: created.id,
        source: { accountId: source.id, id: created.source.id, statement: null },
        destination: { accountId: destination.id, id: created.destination.id, statement: null },
      };

      for (const side of SIDES) {
        await reconcile(pair[side], BALANCES[side], states[side] ?? 'uncleared');
      }

      return pair;
    }

    async function reconcile(leg: Leg, balance: string, state: State): Promise<void> {
      if (state === 'uncleared') return;

      leg.statement = await api().open(leg.accountId, STATEMENT_DATE, balance);
      await api().ticks(leg.accountId, leg.statement, { tick: [leg.id] }).expect(200);

      if (state === 'cleared') {
        await api().finish(leg.accountId, leg.statement).expect(200);
      }
    }

    const expectUntouched = (pair: Pair): void => {
      expect(rowOf(pair.source.id)?.amount).toBe(-15000n);
      expect(rowOf(pair.destination.id)?.amount).toBe(15000n);
      expect(transferOf(pair.transferId)).toBeDefined();
    };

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
      it.each<[string, Partial<Record<SideName, State>>, SideName, string]>([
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
    const client = (): ReconciliationClient => reconciliationClient(app, ALICE_ORG);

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
