import type { INestApplication } from '@nestjs/common';
import { ALICE, ALICE_ORG, base, buildBankTestApp, send } from '../../support/bank/build-bank-test-app.js';
import type { InMemoryBankRepos } from '../../support/bank/in-memory/in-memory-bank-repos.js';
import { isoDay, newTransactionAccount, transactionPath } from '../../support/bank/transactions/transactions-e2e.js';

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

  describe('create, edit and delete', () => {
    it.each([null, ALICE_ORG])('works under the prefix of %p', async (orgId) => {
      const accountId = await newAccount(orgId);
      const prefix = base(orgId);

      const created = await send(app, 'post', transactionPath(prefix, accountId), ALICE, {
        date: '2026-01-10', amount: '-1234.56', description: '  Rent  ', notes: 'January', counterparty: '  Landlord  ',
      }).expect(201);

      expect(created.headers['x-cache-invalidate']).toBe(prefix);
      expect(created.body).toEqual({
        id: expect.any(Number),
        date: '2026-01-10',
        amount: '-1234.56',
        description: 'Rent',
        notes: 'January',
        counterparty: 'Landlord',
        category_id: null,
        payment_generated: false,
        reconciliation: null,
        transfer: null,
        bill: null,
        created_at: expect.any(String),
        updated_at: expect.any(String),
      });
      expect(repos.transactions.rows.find((row) => row.id === created.body.id)?.amount).toBe(-123456n);

      const edited = await send(app, 'patch', transactionPath(prefix, accountId, created.body.id), ALICE, {
        amount: '10', notes: null, counterparty: '  ',
      }).expect(200);
      expect(edited.body).toMatchObject({ amount: '10.00', notes: null, counterparty: null, description: 'Rent', payment_generated: false });

      await send(app, 'delete', transactionPath(prefix, accountId, created.body.id), ALICE).expect(204);
      expect(repos.transactions.rows.some((row) => row.id === created.body.id)).toBe(false);
    });

    it.each([
      ['BRL', '-0.01', '-0.01'],
      ['JPY', '500', '500'],
      ['BHD', '1.234', '1.234'],
      ['BRL', '100000000000.00', '100000000000.00'],
    ])('accepts %s amounts like %p', async (currency, amount, expected) => {
      const accountId = await newAccount(null, { currency });

      const response = await send(app, 'post', transactionPath('/bank', accountId), ALICE, {
        date: '2026-01-02', amount, description: 'ok',
      }).expect(201);

      expect(response.body.amount).toBe(expected);
    });

    it('defaults counterparty to null when omitted', async () => {
      const accountId = await newAccount();

      const response = await send(app, 'post', transactionPath('/bank', accountId), ALICE, {
        date: '2026-01-02', amount: '1', description: 'ok',
      }).expect(201);

      expect(response.body.counterparty).toBeNull();
    });

    it('accepts UTC today + 1 day and a 255-character description', async () => {
      const accountId = await newAccount();

      await send(app, 'post', transactionPath('/bank', accountId), ALICE, {
        date: isoDay(1), amount: '1', description: 'd'.repeat(255),
      }).expect(201);
    });

    it.each([
      ['a zero amount', 'BRL', { amount: '0.00' }],
      ['three decimals in BRL', 'BRL', { amount: '10.555' }],
      ['decimals in JPY', 'JPY', { amount: '1.5' }],
      ['four decimals in BHD', 'BHD', { amount: '1.2345' }],
      ['an amount over 10^13 minor units', 'BRL', { amount: '100000000000.01' }],
      ['a date after UTC today + 1 day', 'BRL', { date: isoDay(2) }],
      ['a missing description', 'BRL', { description: undefined }],
      ['a blank description', 'BRL', { description: '  ' }],
      ['a 256-character description', 'BRL', { description: 'd'.repeat(256) }],
      ['2001-character notes', 'BRL', { notes: 'n'.repeat(2001) }],
      ['a 256-character counterparty', 'BRL', { counterparty: 'c'.repeat(256) }],
      ['an unknown field', 'BRL', { color: 'red' }],
      ['accountId', 'BRL', { accountId: 1 }],
      ['account_id', 'BRL', { account_id: 1 }],
      ['userId', 'BRL', { userId: 1 }],
      ['organizationId', 'BRL', { organizationId: 1 }],
      ['sent_to_accountant_at', 'BRL', { sent_to_accountant_at: '2026-01-01T00:00:00Z' }],
      ['a computed balance', 'BRL', { balance: '1.00' }],
    ])('rejects %s with a 400', async (_label, currency, fields) => {
      const accountId = await newAccount(null, { currency });
      const before = repos.transactions.rows.length;

      await send(app, 'post', transactionPath('/bank', accountId), ALICE, {
        date: '2026-01-02', amount: '1', description: 'ok', ...fields,
      }).expect(400);
      expect(repos.transactions.rows.length).toBe(before);
    });

    it('answers 409 on every write of an archived account', async () => {
      const accountId = await newAccount();
      const created = await send(app, 'post', transactionPath('/bank', accountId), ALICE, {
        date: '2026-01-02', amount: '1', description: 'x',
      }).expect(201);
      await send(app, 'post', `/bank/accounts/${accountId}/archive.json`, ALICE).expect(200);

      const responses = [
        await send(app, 'post', transactionPath('/bank', accountId), ALICE, { date: '2026-01-02', amount: '1', description: 'x' }),
        await send(app, 'patch', transactionPath('/bank', accountId, created.body.id), ALICE, { notes: 'x' }),
        await send(app, 'delete', transactionPath('/bank', accountId, created.body.id), ALICE),
      ];

      responses.forEach((response) => {
        expect(response.status).toBe(409);
        expect(response.body.error.code).toBe('ACCOUNT_ARCHIVED');
      });
    });
  });
});
