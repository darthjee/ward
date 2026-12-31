import type { INestApplication } from '@nestjs/common';
import { CONTEXTS } from '../../support/bank/bank-e2e.js';
import { ALICE, ALICE_ORG, base, buildBankTestApp, send } from '../../support/bank/build-bank-test-app.js';
import { createOwnerFixtures, NOT_FOUND_CASES, type OwnerFixtures } from '../../support/bank/owner-matrix.js';
import { newTransactionAccount, transactionPath } from '../../support/bank/transactions/transactions-e2e.js';

jest.mock('../../../src/bank/transactions/ledger.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/transactions/bill-link.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-bill-link.query.js'));
jest.mock('../../../src/bank/transactions/payment-generated.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-payment-generated.query.js'));
jest.mock('../../../src/bank/accounts/account-balances.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/reconciliations/reconciliation.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-reconciliation.query.js'));
jest.mock('../../../src/bank/provider-bills/provider-bills-summary.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-provider-bills-summary.query.js'));
jest.mock('../../../src/bank/transfers/transfer-counterpart.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-transfer-counterpart.query.js'));

describe('bank ledger filters (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    ({ app } = await buildBankTestApp());
  }, 30_000);

  afterAll(async () => {
    await app.close();
  });

  const newAccount = newTransactionAccount(() => app);

  describe.each(CONTEXTS)('%s ledger', (_context, orgId) => {
    let accountId: number;

    const ledger = (query = '') =>
      send(app, 'get', `${transactionPath(base(orgId), accountId)}${query}`, ALICE);
    const descriptions = (body: { transactions: Array<{ description: string }> }) =>
      body.transactions.map((row) => row.description);

    beforeAll(async () => {
      accountId = await newAccount(orgId, { opening_balance: '100.00' });
      const rows = [
        { date: '2026-01-02', amount: '1.00', description: 'Rent 100%' },
        { date: '2026-01-03', amount: '2.00', description: 'groceries', notes: 'weekly_shop' },
        { date: '2026-01-04', amount: '3.00', description: 'transfer', counterparty: 'The Landlord' },
      ];

      for (const row of rows) {
        await send(app, 'post', transactionPath(base(orgId), accountId), ALICE, row).expect(201);
      }
    });

    it.each([
      ['?date_from=2026-01-03', ['transfer', 'groceries']],
      ['?date_to=2026-01-03', ['groceries', 'Rent 100%']],
      ['?date_from=2026-01-03&date_to=2026-01-03', ['groceries']],
      ['?q=LANDLORD', ['transfer']],
      ['?q=%25', ['Rent 100%']],
      ['?q=_', ['groceries']],
      ['?q=%20%20rent%20100%25%20', ['Rent 100%']],
      ['?q=r&date_from=2026-01-03', ['transfer', 'groceries']],
      ['?q=%20&page=1', ['transfer', 'groceries', 'Rent 100%']],
    ])('filters with %s', async (query, expected) => {
      const { body } = await ledger(query).expect(200);

      expect(descriptions(body)).toEqual(expected);
      expect(body.pagination).toEqual({ page: 1, per_page: 50, total_pages: 1, total_count: expected.length });
    });

    it('keeps the account balance, the row fields and the opening row under a filter', async () => {
      const { body } = await ledger('?q=groceries').expect(200);

      expect(body.transactions).toEqual([expect.objectContaining({
        balance: '103.00', transfer: null, reconciliation: null, payment_generated: false,
      })]);
      expect(body.opening).toEqual({ date: '2026-01-01', amount: '100.00', balance: '100.00' });
    });

    it('answers an empty ledger with the opening row when nothing matches', async () => {
      const { body } = await ledger('?q=nothing').expect(200);

      expect(body.transactions).toEqual([]);
      expect(body.opening).not.toBeNull();
      expect(body.pagination).toEqual({ page: 1, per_page: 50, total_pages: 1, total_count: 0 });
    });

    it('answers no rows and no opening row past the last filtered page', async () => {
      const { body } = await ledger('?q=rent&page=2').expect(200);

      expect(body.transactions).toEqual([]);
      expect(body.opening).toBeNull();
      expect(body.pagination).toMatchObject({ page: 2, total_pages: 1, total_count: 1 });
    });

    it.each(['page=0', 'page=1&page=2'])('keeps the page 400 for %s', async (query) => {
      await ledger(`?${query}`).expect(400);
    });

    it.each([
      'category_id=1', 'limit=5', 'q=a&q=b', 'q[]=a', 'q[x]=a', 'page[]=1',
      'date_from=', 'date_to=2026-02-30', 'date_from=2026-1-1', 'date_from=2026-01-01&date_from=2026-01-02',
      'date_from=2026-01-02&date_to=2026-01-01', `q=${'a'.repeat(256)}`,
    ])('answers 400 VALIDATION_FAILED for %s', async (query) => {
      const { body } = await ledger(`?${query}`).expect(400);

      expect(body.error.code).toBe('VALIDATION_FAILED');
    });
  });

  describe('foreign and wrong-context accounts', () => {
    let fixtures: OwnerFixtures;

    beforeAll(async () => {
      fixtures = await createOwnerFixtures(app);
    });

    it.each(NOT_FOUND_CASES.map((matrixCase) => [matrixCase.label, matrixCase]))(
      'answers 404 to a filtered read of %s',
      async (_label, { user, admin, orgId, accountId }) => {
        const path = `${transactionPath(base(orgId), accountId(fixtures))}?q=x&date_from=2026-01-01`;

        await send(app, 'get', path, user, undefined, admin).expect(404);
      },
    );

    it('rejects a bad query on an unknown account before reading it', async () => {
      await send(app, 'get', `${transactionPath(`/orgs/${ALICE_ORG}/bank`, 999999)}?nope=1`, ALICE).expect(400);
    });
  });
});
