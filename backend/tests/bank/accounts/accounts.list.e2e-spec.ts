import type { INestApplication } from '@nestjs/common';
import { ALICE, ALICE_ORG, BOB, BOB_ORG, buildBankTestApp, createAccount, send } from '../../support/bank/build-bank-test-app.js';
import { AccountBalancesQuery } from '../../support/bank/in-memory/in-memory-ledger.query.js';

jest.mock('../../../src/bank/transactions/ledger.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/accounts/account-balances.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/reconciliations/reconciliation.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-reconciliation.query.js'));
jest.mock('../../../src/bank/provider-bills/provider-bills-summary.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-provider-bills-summary.query.js'));
jest.mock('../../../src/bank/transfers/transfer-counterpart.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-transfer-counterpart.query.js'));

// Regular bank accounts: the list and the detail, and the `account_number` masking.

describe('bank account routes (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    ({ app } = await buildBankTestApp());
  }, 30_000);

  afterAll(async () => {
    await app.close();
  });

  describe('list and detail', () => {
    it('lists regular accounts sorted by name, masked, hiding archived ones unless asked', async () => {
      const zeta = await createAccount(app, BOB, BOB_ORG, { name: 'Zeta', account_number: '0001234' });
      const alpha = await createAccount(app, BOB, BOB_ORG, { name: 'alpha' });
      const gone = await createAccount(app, BOB, BOB_ORG, { name: 'Middle' });
      await send(app, 'post', `/orgs/${BOB_ORG}/bank/accounts/${gone.id}/archive.json`, BOB).expect(200);

      const active = await send(app, 'get', `/orgs/${BOB_ORG}/bank/accounts.json`, BOB).expect(200);
      const all = await send(app, 'get', `/orgs/${BOB_ORG}/bank/accounts.json?archived=true`, BOB).expect(200);
      const names = (body: Array<{ name: string }>) => body.map((account) => account.name);

      expect(names(active.body)).not.toContain('Middle');
      expect(names(active.body).indexOf('alpha')).toBeLessThan(names(active.body).indexOf('Zeta'));
      expect(active.body.find((account: { id: number }) => account.id === zeta.id).account_number).toBe('•••• 1234');
      expect(all.body.find((account: { id: number }) => account.id === gone.id).archived_at).toEqual(expect.any(String));
      expect(names(all.body)).toEqual(expect.arrayContaining(['alpha', 'Middle', 'Zeta']));
      expect(alpha.type).toBe('regular');
    });

    it('computes every list balance with a single grouped query', async () => {
      await createAccount(app, ALICE, null);
      await createAccount(app, ALICE, null);
      const before = AccountBalancesQuery.groupedCalls;

      await send(app, 'get', '/bank/accounts.json', ALICE).expect(200);

      expect(AccountBalancesQuery.groupedCalls - before).toBe(1);
    });

    it('rejects an unknown type and an invalid archived flag', async () => {
      await send(app, 'get', '/bank/accounts.json?type=savings', ALICE).expect(400);
      await send(app, 'get', '/bank/accounts.json?archived=maybe', ALICE).expect(400);
    });

    it('returns the full account number and the current balance on the detail', async () => {
      const account = await createAccount(app, ALICE, null, {
        account_number: '98765-4', opening_date: '2026-01-01', opening_balance: '100.00',
      });
      await send(app, 'post', `/bank/accounts/${account.id}/transactions.json`, ALICE, {
        date: '2026-01-05', amount: '-25.50', description: 'Groceries',
      }).expect(201);

      const response = await send(app, 'get', `/bank/accounts/${account.id}.json`, ALICE).expect(200);

      expect(response.body).toMatchObject({ account_number: '98765-4', opening_balance: '100.00', balance: '74.50' });
    });
  });

  describe('account_number masking', () => {
    it('masks the number on every write response and returns it in full only on the detail', async () => {
      const masked = '•••• 65-4';
      const prefix = `/orgs/${ALICE_ORG}/bank/accounts`;
      const created = await send(app, 'post', `${prefix}.json`, ALICE, {
        name: 'Masking check', account_number: '98765-4',
      }).expect(201);
      const path = `${prefix}/${created.body.id}`;

      const patched = await send(app, 'patch', `${path}.json`, ALICE, { notes: 'n' }).expect(200);
      const archived = await send(app, 'post', `${path}/archive.json`, ALICE).expect(200);
      const unarchived = await send(app, 'post', `${path}/unarchive.json`, ALICE).expect(200);
      const detail = await send(app, 'get', `${path}.json`, ALICE).expect(200);

      [created, patched, archived, unarchived].forEach((response) => {
        expect(response.body.account_number).toBe(masked);
      });
      expect(detail.body.account_number).toBe('98765-4');
    });
  });
});
