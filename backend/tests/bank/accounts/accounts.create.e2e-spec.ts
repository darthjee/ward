import type { INestApplication } from '@nestjs/common';
import { ALICE, ALICE_ORG, BOB, BOB_ORG, buildBankTestApp, createAccount, send } from '../../support/bank/build-bank-test-app.js';
import type { InMemoryBankRepos } from '../../support/bank/in-memory/in-memory-bank-repos.js';

jest.mock('../../../src/bank/transactions/ledger.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/accounts/account-balances.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/reconciliations/reconciliation.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-reconciliation.query.js'));
jest.mock('../../../src/bank/provider-bills/provider-bills-summary.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-provider-bills-summary.query.js'));
jest.mock('../../../src/bank/transfers/transfer-counterpart.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-transfer-counterpart.query.js'));

// Regular bank accounts: create (defaults and validation) and name uniqueness.

const TODAY = new Date().toISOString().slice(0, 10);

describe('bank account routes (e2e)', () => {
  let app: INestApplication;
  let repos: InMemoryBankRepos;

  beforeAll(async () => {
    ({ app, repos } = await buildBankTestApp());
  }, 30_000);

  afterAll(async () => {
    await app.close();
  });

  describe('create', () => {
    it('defaults type, currency, opening date and balance, and trims the name', async () => {
      const response = await send(app, 'post', '/bank/accounts.json', ALICE, { name: '  Defaults  ' }).expect(201);

      expect(response.body).toEqual({
        id: expect.any(Number),
        type: 'regular',
        name: 'Defaults',
        bank_name: null,
        branch: null,
        account_number: null,
        currency: 'BRL',
        opening_date: TODAY,
        opening_balance: '0.00',
        balance: '0.00',
        archived_at: null,
        notes: null,
        created_at: expect.any(String),
        updated_at: expect.any(String),
      });
    });

    it('stores the opening balance in minor units of the currency', async () => {
      const response = await send(app, 'post', '/bank/accounts.json', ALICE, {
        name: 'Yen', currency: 'JPY', opening_balance: '500', opening_date: '2026-01-01',
      }).expect(201);

      expect(response.body).toMatchObject({ currency: 'JPY', opening_balance: '500', balance: '500' });
      expect(repos.accounts.rows.find((row) => row.id === response.body.id)?.openingBalance).toBe(500n);
    });

    it('accepts a 255-character name', async () => {
      await send(app, 'post', '/bank/accounts.json', ALICE, { name: 'n'.repeat(255) }).expect(201);
    });

    it.each([
      ['an unknown type', { name: 'x', type: 'savings' }],
      ['a missing name', {}],
      ['a blank name', { name: '' }],
      ['a whitespace-only name', { name: '   ' }],
      ['a 256-character name', { name: 'n'.repeat(256) }],
      ['a 65-character bank_name', { name: 'x', bank_name: 'b'.repeat(65) }],
      ['a 65-character branch', { name: 'x', branch: 'b'.repeat(65) }],
      ['a 65-character account_number', { name: 'x', account_number: 'b'.repeat(65) }],
      ['2001-character notes', { name: 'x', notes: 'b'.repeat(2001) }],
      ['an unsupported currency', { name: 'x', currency: 'XYZ' }],
      ['too many opening decimals', { name: 'x', opening_balance: '1.005' }],
      ['an unknown field', { name: 'x', color: 'red' }],
      ['userId', { name: 'x', userId: 8 }],
      ['user_id', { name: 'x', user_id: 8 }],
      ['organizationId', { name: 'x', organizationId: 4 }],
      ['organization_id', { name: 'x', organization_id: 4 }],
      ['a computed balance', { name: 'x', balance: '10.00' }],
    ])('rejects %s with a 400', async (_label, body) => {
      const before = repos.accounts.rows.length;

      await send(app, 'post', '/bank/accounts.json', ALICE, body).expect(400);
      expect(repos.accounts.rows.length).toBe(before);
    });
  });

  describe('name uniqueness', () => {
    it('answers 409 on a case-insensitive clash with an active account of the same owner', async () => {
      await createAccount(app, ALICE, null, { name: 'Clash Bank' });

      const response = await send(app, 'post', '/bank/accounts.json', ALICE, { name: 'clash bank' }).expect(409);

      expect(response.body.error.code).toBe('ACCOUNT_NAME_TAKEN');
    });

    it('clashes within one organization', async () => {
      await createAccount(app, ALICE, ALICE_ORG, { name: 'Org Clash' });

      await send(app, 'post', `/orgs/${ALICE_ORG}/bank/accounts.json`, ALICE, { name: 'ORG CLASH' }).expect(409);
    });

    it('allows the same name in Personal and an organization, and in two organizations', async () => {
      await createAccount(app, ALICE, null, { name: 'Shared Name' });

      await createAccount(app, ALICE, ALICE_ORG, { name: 'Shared Name' });
      await createAccount(app, BOB, BOB_ORG, { name: 'Shared Name' });
      await createAccount(app, BOB, null, { name: 'Shared Name' });
    });

    it('never clashes with an archived name, but unarchiving onto an active name answers 409', async () => {
      const old = await createAccount(app, ALICE, null, { name: 'Recycled' });
      const archived = await send(app, 'post', `/bank/accounts/${old.id}/archive.json`, ALICE).expect(200);
      await createAccount(app, ALICE, null, { name: 'RECYCLED' });

      const response = await send(app, 'post', `/bank/accounts/${old.id}/unarchive.json`, ALICE).expect(409);

      expect(archived.headers['x-cache-invalidate']).toBe('/bank');
      expect(response.body.error.code).toBe('ACCOUNT_NAME_TAKEN');
      expect(response.headers['x-cache-invalidate']).toBeUndefined();
    });

    it('answers 409 on a rename clash', async () => {
      await createAccount(app, ALICE, null, { name: 'Taken' });
      const other = await createAccount(app, ALICE, null);

      await send(app, 'patch', `/bank/accounts/${other.id}.json`, ALICE, { name: 'taken' }).expect(409);
    });
  });
});
