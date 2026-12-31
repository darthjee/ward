import type { INestApplication } from '@nestjs/common';
import { accountantE2e, OCTOBER, resetBankRows } from '../../support/bank/accountant/accountant.fixtures.js';
import { CONTEXTS, uniqueName } from '../../support/bank/bank-e2e.js';
import { ALICE, base, buildBankTestApp, send } from '../../support/bank/build-bank-test-app.js';
import { createCategory } from '../../support/bank/categories/categories-e2e.js';
import type { InMemoryBankRepos } from '../../support/bank/in-memory/in-memory-bank-repos.js';
import { transferE2e } from '../../support/bank/transfers/transfers-e2e.js';

jest.mock('../../../src/bank/transactions/ledger.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/transactions/bill-link.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-bill-link.query.js'));
jest.mock('../../../src/bank/transactions/payment-generated.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-payment-generated.query.js'));
jest.mock('../../../src/bank/accounts/account-balances.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/provider-bills/provider-bills-summary.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-provider-bills-summary.query.js'));
jest.mock('../../../src/bank/accountant/accountant-charges.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-accountant-charges.query.js'));
jest.mock('../../../src/bank/reconciliations/reconciliation.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-reconciliation.query.js'));
jest.mock('../../../src/bank/transfers/transfer-counterpart.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-transfer-counterpart.query.js'));

// Categories on transactions and the refunds of the accountant hand-off (provider-expense.md).

describe('accountant hand-off refunds (e2e)', () => {
  let app: INestApplication;
  let repos: InMemoryBankRepos;

  const { createProvider, transactionsPath, addTransaction, preview, mark, previewIds, sentAtOf } =
    accountantE2e(() => app, () => repos);
  const transfers = transferE2e(() => app, () => repos);

  beforeAll(async () => {
    ({ app, repos } = await buildBankTestApp());
  }, 30_000);

  beforeEach(() => resetBankRows(repos));

  afterAll(async () => {
    await app.close();
  });

  describe.each(CONTEXTS)('in the %s context', (_context, orgId) => {
    const categoryOf = async (kind: 'income' | 'expense'): Promise<number> =>
      (await createCategory(app, ALICE, orgId, { kind })).id;
    const patch = (accountId: number, id: number, body: object) =>
      send(app, 'patch', `${base(orgId)}/accounts/${accountId}/transactions/${id}.json`, ALICE, body);

    it('previews, marks and unmarks a refund as a positive row, rejecting payments', async () => {
      const account = await createProvider(orgId);
      const charge = await addTransaction(orgId, account, '-100.00', '2026-10-01');
      const payment = await addTransaction(orgId, account, '100.00', '2026-10-02');
      const income = await addTransaction(orgId, account, '5.00', '2026-10-03');
      const refund = await addTransaction(orgId, account, '30.00', '2026-10-04');
      await patch(account, income, { category_id: await categoryOf('income') }).expect(200);
      const expense = await categoryOf('expense');
      const tagged = await patch(account, refund, { category_id: expense }).expect(200);

      expect(tagged.body).toMatchObject({ category_id: expense, sent_to_accountant_at: null });
      const listed = (await preview(orgId, OCTOBER).expect(200)).body.charges;
      expect(listed.map((row: { id: number; amount: string }) => [row.id, row.amount])).toEqual([[charge, '-100.00'], [refund, '30.00']]);

      await mark(orgId, 'sent', { transaction_ids: [refund, payment] }).expect(400);
      await mark(orgId, 'sent', { transaction_ids: [refund] }).expect(200);
      expect(sentAtOf(refund)).toBeInstanceOf(Date);
      await mark(orgId, 'unsent', { transaction_ids: [refund] }).expect(200);
      expect(sentAtOf(refund)).toBeNull();
    });

    it('keeps an archived category\'s refunds, and lets a sent row that stopped being one be unmarked', async () => {
      const account = await createProvider(orgId);
      const refund = await addTransaction(orgId, account, '30.00');
      const expense = await categoryOf('expense');
      await patch(account, refund, { category_id: expense }).expect(200);
      await mark(orgId, 'sent', { transaction_ids: [refund] }).expect(200);
      await send(app, 'post', `${base(orgId)}/categories/${expense}/archive.json`, ALICE).expect(200);

      expect(await previewIds(orgId, `${OCTOBER}&include_sent=true`)).toEqual([refund]);

      await send(app, 'patch', `${base(orgId)}/categories/${expense}.json`, ALICE, { kind: 'income' }).expect(200);
      expect(await previewIds(orgId, `${OCTOBER}&include_sent=true`)).toEqual([]);
      const ledger = (await send(app, 'get', transactionsPath(orgId, account), ALICE).expect(200)).body;
      expect(ledger.transactions[0]).toMatchObject({ category_id: expense, sent_to_accountant_at: expect.any(String) });

      await mark(orgId, 'unsent', { transaction_ids: [refund] }).expect(200);
      expect(sentAtOf(refund)).toBeNull();
    });

    it('answers 422 CATEGORY_NOT_FOUND for the other context\'s category', async () => {
      const account = await createProvider(orgId);
      const foreign = (await createCategory(app, ALICE, orgId === null ? 3 : null, { name: uniqueName('Other') })).id;

      const response = await send(app, 'post', transactionsPath(orgId, account), ALICE, {
        date: '2026-10-01', amount: '1', description: 'x', category_id: foreign,
      }).expect(422);

      expect(response.body.error).toEqual({ code: 'CATEGORY_NOT_FOUND', message: 'category not found' });
    });

    it('categorises one side of a transfer without mirroring it to the counterpart', async () => {
      const source = await transfers.account(orgId);
      const destination = await transfers.account(orgId);
      const { transfer } = (await transfers.post(orgId, source.id, transfers.body(destination.id)).expect(201)).body;
      const expense = await categoryOf('expense');

      const edited = await patch(source.id, transfer.source.id, { category_id: expense, amount: '-10.00' }).expect(200);

      expect(edited.body).toMatchObject({ category_id: expense, amount: '-10.00' });
      expect((await transfers.ledger(orgId, destination.id)).transactions[0]).toMatchObject({ category_id: null, amount: '10.00' });
    });
  });
});
