import type { INestApplication } from '@nestjs/common';
import { Transaction } from '../../../src/bank/entities/transaction.entity.js';
import { ALICE, ALICE_ORG, buildBankTestApp, send } from '../../support/bank/build-bank-test-app.js';
import type { InMemoryBankRepos } from '../../support/bank/in-memory/in-memory-bank-repos.js';
import { ownerKeysIn } from '../../support/bank/owner-matrix.js';
import { reconciliationClient } from '../../support/bank/reconciliations/reconciliation-e2e.js';
import { DAY_MS, newTransactionAccount, transactionPath } from '../../support/bank/transactions/transactions-e2e.js';

jest.mock('../../../src/bank/transactions/ledger.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/transactions/bill-link.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-bill-link.query.js'));
jest.mock('../../../src/bank/transactions/payment-generated.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-payment-generated.query.js'));
jest.mock('../../../src/bank/accounts/account-balances.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/reconciliations/reconciliation.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-reconciliation.query.js'));
jest.mock('../../../src/bank/provider-bills/provider-bills-summary.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-provider-bills-summary.query.js'));
jest.mock('../../../src/bank/transfers/transfer-counterpart.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-transfer-counterpart.query.js'));

describe('bank transaction routes (e2e)', () => {
  let app: INestApplication;
  let repos: InMemoryBankRepos;

  beforeAll(async () => {
    ({ app, repos } = await buildBankTestApp());
  }, 30_000);

  afterAll(async () => {
    await app.close();
  });

  const newAccount = newTransactionAccount(() => app);

  describe('ledger envelope', () => {
    let accountId: number;

    beforeAll(async () => {
      accountId = await newAccount(ALICE_ORG, { opening_balance: '1000.00', opening_date: '2026-01-01' });
      for (let index = 1; index <= 120; index++) {
        repos.transactions.rows.push(Object.assign(new Transaction(), {
          id: 100000 + index,
          accountId,
          date: new Date(Date.UTC(2025, 11, 1) + index * DAY_MS).toISOString().slice(0, 10),
          amount: 100n,
          description: `t${index}`,
          notes: null,
          counterparty: index === 120 ? 'Landlord' : null,
          createdAt: new Date(),
          updatedAt: new Date(),
        }));
      }
    });

    const ledger = (query = '') =>
      send(app, 'get', `${transactionPath(`/orgs/${ALICE_ORG}/bank`, accountId)}${query}`, ALICE);

    it('serves 50 rows per page, newest first, with the opening row only on the last page', async () => {
      const first = await ledger().expect(200);
      const second = await ledger('?page=2').expect(200);
      const last = await ledger('?page=3').expect(200);

      expect(first.body.pagination).toEqual({ page: 1, per_page: 50, total_pages: 3, total_count: 120 });
      expect(first.body.transactions).toHaveLength(50);
      expect(second.body.transactions).toHaveLength(50);
      expect(last.body.transactions).toHaveLength(20);
      expect(first.body.opening).toBeNull();
      expect(second.body.opening).toBeNull();
      // 30 transactions dated before the anchor (Dec 2025): opening = 1000.00 - 30 × 1.00.
      expect(last.body.opening).toEqual({ date: '2026-01-01', amount: '970.00', balance: '970.00' });
      expect(first.body.transactions[0]).toEqual({
        id: 100120, date: expect.any(String), amount: '1.00', description: 't120', notes: null, counterparty: 'Landlord', category_id: null, payment_generated: false, reconciliation: null, transfer: null, bill: null, balance: '1090.00',
      });
      expect([...first.body.transactions, ...second.body.transactions, ...last.body.transactions]
        .every((row: { payment_generated: unknown }) => row.payment_generated === false)).toBe(true);
      expect(second.body.transactions[0].balance).toBe('1040.00');
      expect(last.body.transactions.at(-1)).toMatchObject({ description: 't1', balance: '971.00' });
      expect(ownerKeysIn(first.body)).toEqual([]);
    });

    it('answers an empty page past the last one, with the same metadata', async () => {
      const response = await ledger('?page=9').expect(200);

      expect(response.body).toEqual({
        transactions: [],
        opening: null,
        pagination: { page: 9, per_page: 50, total_pages: 3, total_count: 120 },
        last_reconciled_date: null,
      });
    });

    it('carries the reconciliation of each row and the last reconciled date, through finish and undo', async () => {
      const client = reconciliationClient(app, ALICE_ORG);
      const { id } = await client.account();
      const tickedId = await client.transaction(id, '2026-01-10', '10.00');
      const otherId = await client.transaction(id, '2026-01-12', '5.00');
      const read = async () => (await send(app, 'get', transactionPath(`/orgs/${ALICE_ORG}/bank`, id), ALICE).expect(200)).body;
      const rowOf = (body: { transactions: Array<{ id: number }> }, rowId: number) => body.transactions.find((row) => row.id === rowId);

      const before = await read();
      expect(before.last_reconciled_date).toBeNull();
      expect(before.transactions.every((row: { reconciliation: unknown }) => row.reconciliation === null)).toBe(true);
      expect(before.opening).not.toHaveProperty('reconciliation');

      const statement = await client.open(id, '2026-01-31', '1010.00');
      await client.ticks(id, statement, { tick: [tickedId] }).expect(200);
      const open = await read();
      expect(rowOf(open, tickedId)).toMatchObject({ reconciliation: { id: statement, status: 'open', statement_date: '2026-01-31' } });
      expect(rowOf(open, otherId)).toMatchObject({ reconciliation: null });
      expect(open.last_reconciled_date).toBeNull();

      await client.finish(id, statement).expect(200);
      const finished = await read();
      expect(rowOf(finished, tickedId)).toMatchObject({ reconciliation: { id: statement, status: 'finished', statement_date: '2026-01-31' } });
      expect(finished.last_reconciled_date).toBe('2026-01-31');

      await client.undo(id, statement).expect(200);
      const undone = await read();
      expect(rowOf(undone, tickedId)).toMatchObject({ reconciliation: { id: statement, status: 'open' } });
      expect(undone.last_reconciled_date).toBeNull();
    });

    it.each(['0', '-1', 'abc', '1.5'])('rejects page=%s with a 400', async (page) => {
      await ledger(`?page=${page}`).expect(400);
    });

    it('works through the backfilling example of transactions.md', async () => {
      const backfilled = await newAccount(null, { opening_balance: '10000', opening_date: '2026-11-01' });
      await send(app, 'post', transactionPath('/bank', backfilled), ALICE, { date: '2026-10-05', amount: '15000', description: 'in' });
      await send(app, 'post', transactionPath('/bank', backfilled), ALICE, { date: '2026-10-20', amount: '-10000', description: 'out' });

      const response = await send(app, 'get', transactionPath('/bank', backfilled), ALICE).expect(200);
      const detail = await send(app, 'get', `/bank/accounts/${backfilled}.json`, ALICE).expect(200);

      expect(response.body.opening).toEqual({ date: '2026-11-01', amount: '5000.00', balance: '5000.00' });
      expect(response.body.transactions.map((row: { balance: string }) => row.balance)).toEqual(['10000.00', '20000.00']);
      expect(detail.body.balance).toBe('10000.00');
    });

    it('edits the opening anchor through the account PATCH', async () => {
      const anchored = await newAccount();

      await send(app, 'patch', `/bank/accounts/${anchored}.json`, ALICE, { opening_balance: '7.00' }).expect(200);
      const response = await send(app, 'get', transactionPath('/bank', anchored), ALICE).expect(200);

      expect(response.body.opening).toMatchObject({ amount: '7.00' });
    });

    it('refreshes the owner prefix on a 2xx PATCH and DELETE, and on no 409 (TRANSACTION_CLEARED)', async () => {
      const client = reconciliationClient(app, ALICE_ORG);
      const { id } = await client.account();
      const kept = await client.transaction(id, '2026-01-10', '10.00');
      const doomed = await client.transaction(id, '2026-01-11', '5.00');
      const statement = await client.open(id, '2026-01-31', '1010.00');
      await client.ticks(id, statement, { tick: [kept] }).expect(200);
      await client.finish(id, statement).expect(200);
      const path = (transactionId: number) => transactionPath(`/orgs/${ALICE_ORG}/bank`, id, transactionId);

      const edited = await send(app, 'patch', path(doomed), ALICE, { description: 'x' }).expect(200);
      const deleted = await send(app, 'delete', path(doomed), ALICE).expect(204);
      const cleared = await send(app, 'patch', path(kept), ALICE, { amount: '11.00' }).expect(409);
      const clearedDelete = await send(app, 'delete', path(kept), ALICE).expect(409);

      expect(cleared.body.error.code).toBe('TRANSACTION_CLEARED');
      expect(edited.headers['x-cache-invalidate']).toBe(`/orgs/${ALICE_ORG}/bank`);
      expect(deleted.headers['x-cache-invalidate']).toBe(`/orgs/${ALICE_ORG}/bank`);
      expect(cleared.headers['x-cache-invalidate']).toBeUndefined();
      expect(clearedDelete.headers['x-cache-invalidate']).toBeUndefined();
    });

    it('is user-scoped (GET) and never (writes) for caching', async () => {
      const get = await ledger().expect(200);
      const post = await send(app, 'post', transactionPath(`/orgs/${ALICE_ORG}/bank`, accountId), ALICE, {
        date: '2026-01-02', amount: '1', description: 'x',
      }).expect(201);

      expect(get.headers['x-cache-allow']).toBe('true');
      expect(get.headers['x-skip-cache']).toBeUndefined();
      expect(get.headers['cache-control']).toBe('private, no-store');
      expect(get.headers['x-cache-invalidate']).toBeUndefined();
      expect(post.headers['x-cache-invalidate']).toBe(`/orgs/${ALICE_ORG}/bank`);
      expect(post.headers['x-skip-cache']).toBe('true');
      expect(post.headers['cache-control']).toBe('no-store');
    });
  });
});
