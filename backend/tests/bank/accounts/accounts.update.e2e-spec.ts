import type { INestApplication } from '@nestjs/common';
import { ALICE, ALICE_ORG, buildBankTestApp, createAccount, send } from '../../support/bank/build-bank-test-app.js';

jest.mock('../../../src/bank/transactions/ledger.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/accounts/account-balances.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/reconciliations/reconciliation.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-reconciliation.query.js'));
jest.mock('../../../src/bank/provider-bills/provider-bills-summary.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-provider-bills-summary.query.js'));
jest.mock('../../../src/bank/transfers/transfer-counterpart.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-transfer-counterpart.query.js'));

// Regular bank accounts: update, archive / unarchive and delete.

describe('bank account routes (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    ({ app } = await buildBankTestApp());
  }, 30_000);

  afterAll(async () => {
    await app.close();
  });

  describe('update', () => {
    it('edits fields and the opening anchor', async () => {
      const account = await createAccount(app, ALICE, null, { bank_name: 'Old' });

      const response = await send(app, 'patch', `/bank/accounts/${account.id}.json`, ALICE, {
        bank_name: 'New', opening_date: '2025-12-31', opening_balance: '-10.10',
      }).expect(200);

      expect(response.body).toMatchObject({ bank_name: 'New', opening_date: '2025-12-31', opening_balance: '-10.10' });
    });

    it.each([
      ['type', { type: 'debt' }],
      ['accountId', { accountId: 1 }],
      ['userId', { userId: 8 }],
      ['organization_id', { organization_id: 4 }],
      ['a computed balance', { balance: '1.00' }],
    ])('rejects %s with a 400', async (_label, body) => {
      const account = await createAccount(app, ALICE, null);

      await send(app, 'patch', `/bank/accounts/${account.id}.json`, ALICE, body).expect(400);
    });

    it('accepts only a rename on an archived account', async () => {
      const account = await createAccount(app, ALICE, null);
      await send(app, 'post', `/bank/accounts/${account.id}/archive.json`, ALICE).expect(200);

      const renamed = await send(app, 'patch', `/bank/accounts/${account.id}.json`, ALICE, { name: 'Renamed archived' });
      const edited = await send(app, 'patch', `/bank/accounts/${account.id}.json`, ALICE, { notes: 'no' });

      expect(renamed.status).toBe(200);
      expect(edited.status).toBe(409);
      expect(edited.body.error.code).toBe('ACCOUNT_ARCHIVED');
    });

    it('allows a currency change before any transaction and locks it afterwards', async () => {
      const account = await createAccount(app, ALICE, null, { opening_balance: '12.00', opening_date: '2026-01-01' });

      const changed = await send(app, 'patch', `/bank/accounts/${account.id}.json`, ALICE, { currency: 'JPY' }).expect(200);
      expect(changed.body).toMatchObject({ currency: 'JPY', opening_balance: '12' });

      await send(app, 'post', `/bank/accounts/${account.id}/transactions.json`, ALICE, {
        date: '2026-01-02', amount: '5', description: 'x',
      }).expect(201);
      const locked = await send(app, 'patch', `/bank/accounts/${account.id}.json`, ALICE, { currency: 'USD' }).expect(409);

      expect(locked.body.error.code).toBe('CURRENCY_LOCKED');
    });
  });

  describe('archive and delete', () => {
    it('archives and unarchives', async () => {
      const account = await createAccount(app, ALICE, null);

      const archived = await send(app, 'post', `/bank/accounts/${account.id}/archive.json`, ALICE).expect(200);
      const restored = await send(app, 'post', `/bank/accounts/${account.id}/unarchive.json`, ALICE).expect(200);

      expect(archived.body.archived_at).toEqual(expect.any(String));
      expect(restored.body.archived_at).toBeNull();
    });

    it('keeps an archived account and its ledger reachable', async () => {
      const account = await createAccount(app, ALICE, null);
      await send(app, 'post', `/bank/accounts/${account.id}/archive.json`, ALICE).expect(200);

      await send(app, 'get', `/bank/accounts/${account.id}.json`, ALICE).expect(200);
      await send(app, 'get', `/bank/accounts/${account.id}/transactions.json`, ALICE).expect(200);
    });

    it('deletes an account without transactions (opening anchor only)', async () => {
      const account = await createAccount(app, ALICE, ALICE_ORG, { opening_balance: '50.00' });

      const response = await send(app, 'delete', `/orgs/${ALICE_ORG}/bank/accounts/${account.id}.json`, ALICE).expect(204);

      expect(response.body).toEqual({});
      await send(app, 'get', `/orgs/${ALICE_ORG}/bank/accounts/${account.id}.json`, ALICE).expect(404);
    });

    it('answers 409 pointing to archive when the account has transactions', async () => {
      const account = await createAccount(app, ALICE, null, { opening_date: '2026-01-01' });
      await send(app, 'post', `/bank/accounts/${account.id}/transactions.json`, ALICE, {
        date: '2026-01-02', amount: '1.00', description: 'x',
      }).expect(201);

      const response = await send(app, 'delete', `/bank/accounts/${account.id}.json`, ALICE).expect(409);

      expect(response.body.error).toEqual({ code: 'ACCOUNT_HAS_TRANSACTIONS', message: expect.stringMatching(/archive/) });
    });
  });
});
