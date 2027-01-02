import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { Transaction } from '../../../src/bank/entities/transaction.entity.js';
import { CONTEXTS } from '../../support/bank/bank-e2e.js';
import { ALICE, base, buildBankTestApp, send } from '../../support/bank/build-bank-test-app.js';
import type { InMemoryBankRepos } from '../../support/bank/in-memory/in-memory-bank-repos.js';
import { seedOrgRoles } from '../../support/bank/owner-matrix.js';
import { transactionPath, transferLinkE2e } from '../../support/bank/transfer-links/transfer-links-e2e.js';
import { dueDay } from '../../support/bank/transfer-schedules/sweep-due.js';
import { transferE2e } from '../../support/bank/transfers/transfers-e2e.js';

jest.mock('../../../src/bank/transactions/ledger.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/transactions/bill-link.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-bill-link.query.js'));
jest.mock('../../../src/bank/transactions/payment-generated.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-payment-generated.query.js'));
jest.mock('../../../src/bank/accounts/account-balances.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/reconciliations/reconciliation.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-reconciliation.query.js'));
jest.mock('../../../src/bank/provider-bills/provider-bills-summary.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-provider-bills-summary.query.js'));
jest.mock('../../../src/bank/transfers/transfer-counterpart.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-transfer-counterpart.query.js'));

const SECRET = 'transfer-sweep-secret-of-32-characters';

// `classification` on every write path (see the investment valuation history spec, *Write paths*),
// asserted on the stored rows.

describe('transaction classification writes (e2e)', () => {
  let app: INestApplication;
  let repos: InMemoryBankRepos;

  const { account, archive, post, body } = transferE2e(() => app, () => repos);
  const { link, unlink, tick } = transferLinkE2e(() => app, () => repos);

  beforeAll(async () => {
    const built = await buildBankTestApp({ WARD_TRANSFER_SWEEP_SECRET: SECRET });
    ({ app, repos } = built);
    seedOrgRoles(built.seedMembership);
  }, 30_000);

  afterAll(async () => {
    await app.close();
  });

  const stored = (id: number): Transaction => repos.transactions.rows.find((row) => row.id === id) as Transaction;
  const rowsOf = (accountId: number) => repos.transactions.rows.filter((row) => row.accountId === accountId);
  const fields = (extra: object = {}) => ({ date: '2026-01-10', amount: '10.00', description: 'Row', ...extra });

  describe.each(CONTEXTS)('%s', (_context, orgId) => {
    const investment = () => account(orgId, { type: 'investment' });
    const create = (accountId: number, extra: object = {}) =>
      send(app, 'post', transactionPath(orgId, accountId, 0).replace('/transactions/0.json', '/transactions.json'), ALICE, fields(extra));
    const patch = (accountId: number, id: number, changes: object) =>
      send(app, 'patch', transactionPath(orgId, accountId, id), ALICE, changes);
    const row = async (accountId: number, extra: object = {}): Promise<number> =>
      (await create(accountId, extra).expect(201)).body.id as number;

    it('stores the sent value on create, else other, whatever the sign', async () => {
      const { id: accountId } = await investment();

      expect(stored(await row(accountId)).classification).toBe('other');
      expect(stored(await row(accountId, { classification: 'yield' })).classification).toBe('yield');
      expect(stored(await row(accountId, { amount: '-10.00', classification: 'application' })).classification).toBe('application');
    });

    it('stores NULL on the rows of other accounts', async () => {
      const { id: accountId } = await account(orgId);

      expect(stored(await row(accountId)).classification).toBeNull();
    });

    it('keeps the value on a PATCH without it and changes it on a PATCH with it', async () => {
      const { id: accountId } = await investment();
      const id = await row(accountId, { classification: 'application' });

      await patch(accountId, id, { description: 'Edited' }).expect(200);
      expect(stored(id).classification).toBe('application');

      await patch(accountId, id, { classification: 'withdrawal' }).expect(200);
      expect(stored(id)).toMatchObject({ classification: 'withdrawal', description: 'Edited', amount: 1000n });
    });

    it.each([null, 'dividend', 'Yield', ''])('answers 400 VALIDATION_FAILED for %p', async (classification) => {
      const { id: accountId } = await investment();
      const id = await row(accountId);

      for (const response of [await create(accountId, { classification }), await patch(accountId, id, { classification })]) {
        expect(response.status).toBe(400);
        expect(response.body.error.code).toBe('VALIDATION_FAILED');
      }
      expect(rowsOf(accountId)).toHaveLength(1);
      expect(stored(id).classification).toBe('other');
    });

    it('answers 400 on a non-investment account, before the category 422 and the archived 409', async () => {
      const { id: accountId } = await account(orgId);
      const id = await row(accountId);
      const sent = { classification: 'yield', category_id: 999999 };
      const expectRejected = async (): Promise<void> => {
        for (const response of [await create(accountId, sent), await patch(accountId, id, sent)]) {
          expect(response.status).toBe(400);
          expect(response.body.error.code).toBe('VALIDATION_FAILED');
        }
      };

      await expectRejected();
      await archive(orgId, accountId);
      await expectRejected();
      expect(rowsOf(accountId)).toHaveLength(1);
    });

    it('answers the ownership 404 before the non-investment 400', async () => {
      const { id: accountId } = await account(orgId);

      await create(999999, { classification: 'yield' }).expect(404);
      await patch(accountId, 999999, { classification: 'yield' }).expect(404);
    });

    it('rejects writes on an archived investment with 409', async () => {
      const { id: accountId } = await investment();
      const id = await row(accountId);
      await archive(orgId, accountId);

      for (const response of [await create(accountId, { classification: 'yield' }), await patch(accountId, id, { classification: 'yield' })]) {
        expect(response.status).toBe(409);
        expect(response.body.error.code).toBe('ACCOUNT_ARCHIVED');
      }
      expect(stored(id).classification).toBe('other');
    });

    it('lets a cleared row change its classification', async () => {
      const { id: accountId } = await investment();
      const id = await row(accountId);
      await tick(accountId, id, true);

      await patch(accountId, id, { classification: 'yield' }).expect(200);

      expect(stored(id).classification).toBe('yield');
    });

    it.each([
      ['regular', 'investment', null, 'application'],
      ['investment', 'regular', 'withdrawal', null],
      ['investment', 'investment', 'withdrawal', 'application'],
      ['regular', 'regular', null, null],
    ])('classifies a %s to %s transfer by account type', async (from, to, out, into) => {
      const source = await account(orgId, { type: from });
      const destination = await account(orgId, { type: to });

      await post(orgId, source.id, body(destination.id)).expect(201);

      expect(rowsOf(source.id).map((candidate) => candidate.classification)).toEqual([out]);
      expect(rowsOf(destination.id).map((candidate) => candidate.classification)).toEqual([into]);
    });

    it('does not accept it on the transfer body', async () => {
      const source = await account(orgId);
      const destination = await investment();

      await post(orgId, source.id, body(destination.id, { classification: 'yield' })).expect(400);

      expect(rowsOf(destination.id)).toEqual([]);
    });

    it('is unchanged by link, unlink and a mirrored edit of the other side', async () => {
      const source = await account(orgId);
      const destination = await investment();
      const out = await row(source.id, { amount: '-150.00' });
      const into = await row(destination.id, { amount: '150.00', classification: 'yield' });

      await link(orgId, source.id, out, into).expect(201);
      expect([stored(out).classification, stored(into).classification]).toEqual([null, 'yield']);

      await patch(source.id, out, { amount: '-200.00' }).expect(200);
      expect(stored(into)).toMatchObject({ amount: 20000n, classification: 'yield' });

      await patch(destination.id, into, { amount: '210.00', classification: 'application' }).expect(200);
      expect(stored(out)).toMatchObject({ amount: -21000n, classification: null });
      expect(stored(into).classification).toBe('application');

      await unlink(orgId, source.id, out).expect(204);
      expect([stored(out).classification, stored(into).classification]).toEqual([null, 'application']);
    });
  });

  describe.each(CONTEXTS)('responses, %s', (_context, orgId) => {
    const collection = (accountId: number): string => `${base(orgId)}/accounts/${accountId}/transactions.json`;
    const create = async (accountId: number, extra: object = {}) =>
      (await send(app, 'post', collection(accountId), ALICE, fields(extra)).expect(201)).body;
    const ledger = async (accountId: number) => (await send(app, 'get', collection(accountId), ALICE).expect(200)).body;

    it('carries the key on every investment transaction object, a legacy NULL row as other', async () => {
      const { id: accountId } = await account(orgId, { type: 'investment' });
      const created = await create(accountId, { classification: 'yield' });
      const legacy = await create(accountId);
      stored(legacy.id).classification = null;

      const edited = await send(app, 'patch', transactionPath(orgId, accountId, legacy.id), ALICE, { description: 'Old' })
        .expect(200);
      const page = await ledger(accountId);

      expect(created.classification).toBe('yield');
      expect(edited.body.classification).toBe('other');
      expect(page.transactions.map((item: { classification: string }) => item.classification)).toEqual(['other', 'yield']);
      expect(page.opening).not.toHaveProperty('classification');
    });

    it('carries it by each side\'s account on transfer, link and linked edit responses', async () => {
      const source = await account(orgId);
      const destination = await account(orgId, { type: 'investment' });
      const transfer = (await post(orgId, source.id, body(destination.id)).expect(201)).body.transfer;

      expect(transfer.source).not.toHaveProperty('classification');
      expect(transfer.destination.classification).toBe('application');
      expect(transfer.destination.transfer.counterpart).not.toHaveProperty('classification');

      const out = (await create(source.id, { amount: '-20.00' })).id;
      const into = (await create(destination.id, { amount: '20.00' })).id;
      const linked = (await link(orgId, source.id, out, into).expect(201)).body.transfer;

      expect(linked.source).not.toHaveProperty('classification');
      expect(linked.destination.classification).toBe('other');

      const edited = await send(app, 'patch', transactionPath(orgId, destination.id, into), ALICE, { amount: '25.00' })
        .expect(200);
      expect(edited.body.classification).toBe('other');
    });

    it.each(['regular', 'debt', 'provider_expense', 'credit_card'])('omits the key on a %s account', async (type) => {
      const extra = type === 'credit_card' ? { type, credit_card: { closing_day: 25, due_day: 5 } } : { type };
      const { id: accountId } = await account(orgId, extra);
      const created = await create(accountId, { amount: '-10.00' });

      expect(created).not.toHaveProperty('classification');
      expect((await ledger(accountId)).transactions[0]).not.toHaveProperty('classification');
    });
  });

  it('classifies the pair a scheduled transfer generates', async () => {
    const source = await account(null, { type: 'investment' });
    const destination = await account(null, { type: 'investment' });
    await repos.transferSchedules.save(repos.transferSchedules.create({
      sourceAccountId: source.id, destinationAccountId: destination.id, amount: 5000n, currency: source.currency as string,
      description: null, notes: null, frequency: 'monthly', dueDay: dueDay(), startsOn: '2000-01-01',
      eligibleFrom: '2000-01-01', status: 'active',
    }));

    await request(app.getHttpServer()).post(`${base(null)}/transfer-schedules/sweep.json`).set('X-Ward-Sweep-Secret', SECRET).expect(200);

    expect(rowsOf(source.id).length).toBeGreaterThan(0);
    expect(new Set(rowsOf(source.id).map((candidate) => candidate.classification))).toEqual(new Set(['withdrawal']));
    expect(new Set(rowsOf(destination.id).map((candidate) => candidate.classification))).toEqual(new Set(['application']));
  });
});
