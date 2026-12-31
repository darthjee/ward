import type { INestApplication } from '@nestjs/common';
import { accountantE2e, OCTOBER, resetBankRows } from '../../support/bank/accountant/accountant.fixtures.js';
import { CONTEXTS } from '../../support/bank/bank-e2e.js';
import { ALICE, ALICE_ORG, base, BOB, BOB_ORG, buildBankTestApp, createAccount, NOT_FOUND_BODY, send } from '../../support/bank/build-bank-test-app.js';
import { AccountantChargesQuery } from '../../support/bank/in-memory/in-memory-accountant-charges.query.js';
import type { InMemoryBankRepos } from '../../support/bank/in-memory/in-memory-bank-repos.js';

jest.mock('../../../src/bank/transactions/ledger.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/transactions/bill-link.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-bill-link.query.js'));
jest.mock('../../../src/bank/transactions/payment-generated.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-payment-generated.query.js'));
jest.mock('../../../src/bank/accounts/account-balances.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/provider-bills/provider-bills-summary.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-provider-bills-summary.query.js'));
jest.mock('../../../src/bank/accountant/accountant-charges.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-accountant-charges.query.js'));
jest.mock('../../../src/bank/reconciliations/reconciliation.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-reconciliation.query.js'));
jest.mock('../../../src/bank/transfers/transfer-counterpart.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-transfer-counterpart.query.js'));

// The accountant hand-off marks (`POST accountant/mark-sent.json` / `mark-unsent.json`,
// docs/agents/modules/bank/provider-expense.md and docs/agents/backend/routes/bank.md, plus the
// decisions of #71), in both owner contexts.

describe('accountant hand-off (e2e)', () => {
  let app: INestApplication;
  let repos: InMemoryBankRepos;

  const {
    createProvider,
    transactionsPath,
    addTransaction,
    preview,
    mark,
    previewIds,
    sentAtOf,
    setSentAt,
    setForAccountant,
    snapshotMarks,
  } = accountantE2e(() => app, () => repos);

  beforeAll(async () => {
    ({ app, repos } = await buildBankTestApp());
  }, 30_000);

  beforeEach(() => resetBankRows(repos));

  afterAll(async () => {
    await app.close();
  });

  describe.each(CONTEXTS)('in the %s context', (_context, orgId) => {
    const otherContext = orgId === null ? ALICE_ORG : null;

    describe('mark sent / unsent', () => {
      it('stamps exactly the posted ids, de-duplicated, and replies with their marks', async () => {
        const account = await createProvider(orgId);
        const a = await addTransaction(orgId, account, '-10.00', '2026-10-01');
        const b = await addTransaction(orgId, account, '-20.00', '2026-10-02');
        const untouched = await addTransaction(orgId, account, '-30.00', '2026-10-03');

        const response = await mark(orgId, 'sent', { transaction_ids: [b, a, b] }).expect(200);

        expect(response.headers['x-cache-invalidate']).toBe(base(orgId));
        expect(response.body).toEqual({
          charges: [
            { id: b, sent_to_accountant_at: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/) },
            { id: a, sent_to_accountant_at: response.body.charges[0].sent_to_accountant_at },
          ],
        });
        expect(sentAtOf(a)).toBeInstanceOf(Date);
        expect(sentAtOf(untouched)).toBeNull();
        expect(await previewIds(orgId)).toEqual([untouched]);
      });

      it('is idempotent: a re-mark keeps the original timestamp', async () => {
        const account = await createProvider(orgId);
        const id = await addTransaction(orgId, account, '-10.00');
        const original = new Date('2026-10-10T10:00:00Z');
        setSentAt(id, original);

        const response = await mark(orgId, 'sent', { transaction_ids: [id] }).expect(200);

        expect(response.body).toEqual({ charges: [{ id, sent_to_accountant_at: original.toISOString() }] });
        expect(sentAtOf(id)).toEqual(original);
      });

      it('mark-unsent clears the mark, and the charge reappears in an unsent-only preview', async () => {
        const account = await createProvider(orgId);
        const sent = await addTransaction(orgId, account, '-10.00');
        const unsent = await addTransaction(orgId, account, '-20.00');
        setSentAt(sent, new Date('2026-10-10T10:00:00Z'));

        const response = await mark(orgId, 'unsent', { transaction_ids: [sent, unsent, sent] }).expect(200);

        expect(response.body).toEqual({
          charges: [
            { id: sent, sent_to_accountant_at: null },
            { id: unsent, sent_to_accountant_at: null },
          ],
        });
        expect(sentAtOf(sent)).toBeNull();
        expect(await previewIds(orgId)).toEqual([sent, unsent]);
      });

      it('for_accountant turned off keeps the marks, drops the account from the preview, and still allows mark-unsent', async () => {
        const account = await createProvider(orgId);
        const id = await addTransaction(orgId, account, '-10.00');
        await mark(orgId, 'sent', { transaction_ids: [id] }).expect(200);
        const stamped = sentAtOf(id);
        setForAccountant(account, false);

        expect(sentAtOf(id)).toEqual(stamped);
        expect(await previewIds(orgId, `${OCTOBER}&include_sent=true`)).toEqual([]);
        const rejected = await mark(orgId, 'sent', { transaction_ids: [id] }).expect(400);
        expect(rejected.body.error).toEqual({ code: 'VALIDATION_FAILED', message: `transaction ${id} is not a hand-off charge` });

        await mark(orgId, 'unsent', { transaction_ids: [id] }).expect(200);
        expect(sentAtOf(id)).toBeNull();

        setForAccountant(account, true);
        expect(await previewIds(orgId)).toEqual([id]);
      });

      it.each(['sent', 'unsent'] as const)('mark-%s answers 404 for another owner\'s or the other context\'s id, writing nothing', async (action) => {
        const account = await createProvider(orgId);
        const own = await addTransaction(orgId, account, '-10.00');
        const otherContextId = await addTransaction(otherContext, await createProvider(otherContext), '-10.00');
        const bobId = await addTransaction(null, await createProvider(null, {}, BOB), '-10.00', '2026-10-05', BOB);
        const before = snapshotMarks();

        for (const foreign of [otherContextId, bobId, 999999]) {
          const response = await mark(orgId, action, { transaction_ids: [own, foreign] }).expect(404);
          expect(response.body).toEqual(NOT_FOUND_BODY);
        }
        expect(snapshotMarks()).toEqual(before);
      });

      it('answers 404 (not 400) when a request mixes a foreign id and a payment', async () => {
        const account = await createProvider(orgId);
        const payment = await addTransaction(orgId, account, '10.00');
        const bobId = await addTransaction(null, await createProvider(null, {}, BOB), '-10.00', '2026-10-05', BOB);

        await mark(orgId, 'sent', { transaction_ids: [payment, bobId] }).expect(404);
        await mark(orgId, 'unsent', { transaction_ids: [payment, bobId] }).expect(404);
      });

      it('answers 404 on a non-member :orgId', async () => {
        await mark(BOB_ORG, 'sent', { transaction_ids: [1] }).expect(404);
        await preview(BOB_ORG, OCTOBER).expect(404);
      });

      it('mark-sent answers 400 naming payments, unflagged and other-type charges, writing nothing', async () => {
        const provider = await createProvider(orgId);
        const unflagged = await createProvider(orgId, { provider_expense: { for_accountant: false } });
        const regular = (await createAccount(app, ALICE, orgId, { opening_date: '2026-01-01' })).id;
        const debt = (await createAccount(app, ALICE, orgId, { type: 'debt', opening_date: '2026-01-01' })).id;
        const charge = await addTransaction(orgId, provider, '-10.00');
        const payment = await addTransaction(orgId, provider, '10.00');
        const unflaggedCharge = await addTransaction(orgId, unflagged, '-10.00');
        const regularCharge = await addTransaction(orgId, regular, '-10.00');
        const debtCharge = await addTransaction(orgId, debt, '-10.00');
        const before = snapshotMarks();

        const response = await mark(orgId, 'sent', {
          transaction_ids: [charge, debtCharge, payment, unflaggedCharge, regularCharge],
        }).expect(400);

        const rejected = [payment, unflaggedCharge, regularCharge, debtCharge].sort((x, y) => x - y);
        expect(response.body.error).toEqual({
          code: 'VALIDATION_FAILED',
          message: `transactions ${rejected.join(', ')} are not hand-off charges`,
        });
        expect(snapshotMarks()).toEqual(before);
      });

      it('mark-unsent answers 400 for a payment or another account type, writing nothing', async () => {
        const provider = await createProvider(orgId);
        const regular = (await createAccount(app, ALICE, orgId, { opening_date: '2026-01-01' })).id;
        const charge = await addTransaction(orgId, provider, '-10.00');
        const payment = await addTransaction(orgId, provider, '10.00');
        const regularCharge = await addTransaction(orgId, regular, '-10.00');
        setSentAt(charge, new Date('2026-10-10T10:00:00Z'));
        const before = snapshotMarks();

        for (const rejected of [payment, regularCharge]) {
          const response = await mark(orgId, 'unsent', { transaction_ids: [charge, rejected] }).expect(400);
          expect(response.body.error).toEqual({ code: 'VALIDATION_FAILED', message: `transaction ${rejected} is not a hand-off charge` });
        }
        expect(snapshotMarks()).toEqual(before);
      });

      it.each([
        ['an empty list', { transaction_ids: [] }],
        ['more than 1000 ids', { transaction_ids: Array.from({ length: 1001 }, (_v, i) => i + 1) }],
        ['a non-integer id', { transaction_ids: [1.5] }],
        ['a string id', { transaction_ids: ['7'] }],
        ['a zero id', { transaction_ids: [0] }],
        ['a missing list', {}],
        ['an extra body field', { transaction_ids: [1], sent_to_accountant_at: '2026-10-10T10:00:00Z' }],
      ])('answers 400 VALIDATION_FAILED on %s', async (_label, body) => {
        for (const action of ['sent', 'unsent'] as const) {
          const response = await mark(orgId, action, body).expect(400);
          expect(response.body.error).toMatchObject({ code: 'VALIDATION_FAILED' });
        }
      });

      it('is allowed on an archived account, while transaction create / edit / delete stay 409', async () => {
        const account = await createProvider(orgId);
        const id = await addTransaction(orgId, account, '-10.00');
        await send(app, 'post', `${base(orgId)}/accounts/${account}/archive.json`, ALICE).expect(200);

        await mark(orgId, 'sent', { transaction_ids: [id] }).expect(200);
        expect(sentAtOf(id)).toBeInstanceOf(Date);
        await mark(orgId, 'unsent', { transaction_ids: [id] }).expect(200);
        expect(sentAtOf(id)).toBeNull();

        const itemPath = `${base(orgId)}/accounts/${account}/transactions/${id}.json`;
        await send(app, 'post', transactionsPath(orgId, account), ALICE, { date: '2026-10-05', amount: '-1.00', description: 'x' }).expect(409);
        await send(app, 'patch', itemPath, ALICE, { description: 'x' }).expect(409);
        await send(app, 'delete', itemPath, ALICE).expect(409);
      });

      it('resolves every posted id in one query', async () => {
        const account = await createProvider(orgId);
        const ids = [await addTransaction(orgId, account, '-1.00'), await addTransaction(orgId, account, '-2.00')];
        AccountantChargesQuery.resolveCalls = 0;

        await mark(orgId, 'sent', { transaction_ids: ids }).expect(200);

        expect(AccountantChargesQuery.resolveCalls).toBe(1);
      });

      it('marks both routes as never', async () => {
        const account = await createProvider(orgId);
        const id = await addTransaction(orgId, account, '-1.00');

        for (const action of ['sent', 'unsent'] as const) {
          const response = await mark(orgId, action, { transaction_ids: [id] }).expect(200);
          expect(response.headers['x-skip-cache']).toBe('true');
          expect(response.headers['cache-control']).toBe('no-store');
        }
      });
    });
  });
});
