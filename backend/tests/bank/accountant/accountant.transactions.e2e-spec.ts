import type { INestApplication } from '@nestjs/common';
import { accountantE2e, OCTOBER, resetBankRows } from '../../support/bank/accountant/accountant.fixtures.js';
import { CONTEXTS } from '../../support/bank/bank-e2e.js';
import { ALICE, base, buildBankTestApp, createAccount, send } from '../../support/bank/build-bank-test-app.js';
import type { InMemoryBankRepos } from '../../support/bank/in-memory/in-memory-bank-repos.js';

jest.mock('../../../src/bank/transactions/ledger.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/transactions/bill-link.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-bill-link.query.js'));
jest.mock('../../../src/bank/transactions/payment-generated.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-payment-generated.query.js'));
jest.mock('../../../src/bank/accounts/account-balances.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/provider-bills/provider-bills-summary.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-provider-bills-summary.query.js'));
jest.mock('../../../src/bank/accountant/accountant-charges.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-accountant-charges.query.js'));
jest.mock('../../../src/bank/reconciliations/reconciliation.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-reconciliation.query.js'));
jest.mock('../../../src/bank/transfers/transfer-counterpart.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-transfer-counterpart.query.js'));

// The accountant hand-off side effects on the transaction routes (`sent_to_accountant_at` on the
// provider charges, cleared by a sign flip, never writable), in both owner contexts.

describe('accountant hand-off (e2e)', () => {
  let app: INestApplication;
  let repos: InMemoryBankRepos;

  const { createProvider, transactionsPath, addTransaction, mark, previewIds, sentAtOf } = accountantE2e(() => app, () => repos);

  beforeAll(async () => {
    ({ app, repos } = await buildBankTestApp());
  }, 30_000);

  beforeEach(() => resetBankRows(repos));

  afterAll(async () => {
    await app.close();
  });

  describe.each(CONTEXTS)('in the %s context', (_context, orgId) => {
    describe('transactions', () => {
      it('carries sent_to_accountant_at only on provider charges (ledger, POST, PATCH)', async () => {
        const provider = await createProvider(orgId, { opening_balance: '0.00' });
        const regular = (await createAccount(app, ALICE, orgId, { opening_date: '2026-01-01' })).id;

        const charge = await send(app, 'post', transactionsPath(orgId, provider), ALICE, { date: '2026-10-05', amount: '-10.00', description: 'Charge' }).expect(201);
        const payment = await send(app, 'post', transactionsPath(orgId, provider), ALICE, { date: '2026-10-06', amount: '10.00', description: 'Payment' }).expect(201);
        const regularCharge = await send(app, 'post', transactionsPath(orgId, regular), ALICE, { date: '2026-10-05', amount: '-10.00', description: 'Coffee' }).expect(201);

        expect(charge.body).toHaveProperty('sent_to_accountant_at', null);
        expect(payment.body).not.toHaveProperty('sent_to_accountant_at');
        expect(regularCharge.body).not.toHaveProperty('sent_to_accountant_at');

        await mark(orgId, 'sent', { transaction_ids: [charge.body.id] }).expect(200);
        const patched = await send(app, 'patch', `${base(orgId)}/accounts/${provider}/transactions/${charge.body.id}.json`, ALICE, { description: 'Edited' }).expect(200);
        expect(patched.body.sent_to_accountant_at).toEqual(expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/));

        const ledger = await send(app, 'get', transactionsPath(orgId, provider), ALICE).expect(200);
        const [paymentRow, chargeRow] = ledger.body.transactions;
        expect(paymentRow).not.toHaveProperty('sent_to_accountant_at');
        expect(chargeRow.sent_to_accountant_at).toBe(patched.body.sent_to_accountant_at);
        expect(ledger.body.opening).not.toHaveProperty('sent_to_accountant_at');

        const regularLedger = await send(app, 'get', transactionsPath(orgId, regular), ALICE).expect(200);
        expect(regularLedger.body.transactions[0]).not.toHaveProperty('sent_to_accountant_at');
      });

      it('a PATCH turning a sent charge positive clears the mark; flipping back yields an unsent charge', async () => {
        const provider = await createProvider(orgId);
        const id = await addTransaction(orgId, provider, '-10.00');
        await mark(orgId, 'sent', { transaction_ids: [id] }).expect(200);
        const itemPath = `${base(orgId)}/accounts/${provider}/transactions/${id}.json`;

        const flipped = await send(app, 'patch', itemPath, ALICE, { amount: '10.00' }).expect(200);
        expect(flipped.body).not.toHaveProperty('sent_to_accountant_at');
        expect(sentAtOf(id)).toBeNull();

        const back = await send(app, 'patch', itemPath, ALICE, { amount: '-10.00' }).expect(200);
        expect(back.body.sent_to_accountant_at).toBeNull();
        expect(await previewIds(orgId)).toEqual([id]);
      });

      it('deleting a sent charge works', async () => {
        const provider = await createProvider(orgId);
        const id = await addTransaction(orgId, provider, '-10.00');
        await mark(orgId, 'sent', { transaction_ids: [id] }).expect(200);

        await send(app, 'delete', `${base(orgId)}/accounts/${provider}/transactions/${id}.json`, ALICE).expect(204);

        expect(await previewIds(orgId, `${OCTOBER}&include_sent=true`)).toEqual([]);
      });

      it.each([
        ['sent_to_accountant_at', { sent_to_accountant_at: '2026-10-10T10:00:00Z' }],
        ['sentToAccountantAt', { sentToAccountantAt: '2026-10-10T10:00:00Z' }],
      ])('rejects a transaction body with %s (400)', async (_label, extra) => {
        const provider = await createProvider(orgId);
        const id = await addTransaction(orgId, provider, '-10.00');

        await send(app, 'post', transactionsPath(orgId, provider), ALICE, { date: '2026-10-05', amount: '-1.00', description: 'x', ...extra }).expect(400);
        await send(app, 'patch', `${base(orgId)}/accounts/${provider}/transactions/${id}.json`, ALICE, extra).expect(400);
        expect(sentAtOf(id)).toBeNull();
      });
    });
  });
});
