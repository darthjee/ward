import type { INestApplication } from '@nestjs/common';
import { describeRequestLogging } from '../../support/bank/account-types/account-type-e2e.js';
import { itAcceptsNestedBodies, itRejectsNestedBodies } from '../../support/bank/account-types/account-type-validation.js';
import { investmentSpec, KINDS } from '../../support/bank/account-types/investment-accounts.fixtures.js';
import { type Body, CONTEXTS, uniqueName } from '../../support/bank/bank-e2e.js';
import { ALICE, base, buildBankTestApp, createAccount, send } from '../../support/bank/build-bank-test-app.js';
import type { InMemoryBankRepos } from '../../support/bank/in-memory/in-memory-bank-repos.js';

jest.mock('../../../src/bank/transactions/ledger.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/accounts/account-balances.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/provider-bills/provider-bills-summary.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-provider-bills-summary.query.js'));
jest.mock('../../../src/bank/transfers/transfer-counterpart.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-transfer-counterpart.query.js'));

// Investment accounts: the validation of the nested `investment` object (and of the debt object next
// to it), on create and PATCH, in both owner contexts; and the request / response logging guard.

describe('investment accounts (e2e)', () => {
  let app: INestApplication;
  let repos: InMemoryBankRepos;

  const spec = investmentSpec(() => app, () => repos);
  const { create: createInvestment, patch, detailsOf } = spec;

  beforeAll(async () => {
    ({ app, repos } = await buildBankTestApp());
  }, 30_000);

  afterAll(async () => {
    await app.close();
  });

  describe.each(CONTEXTS)('in the %s context', (_context, orgId) => {
    const prefix = base(orgId);

    describe('validation', () => {
      itRejectsNestedBodies(spec, orgId, {
        cases: [
          ['yield_rate without yield_period', { yield_rate: '1.5' }],
          ['yield_period without yield_rate', { yield_period: 'monthly' }],
          ['a negative liquidity_days', { liquidity_days: -1 }],
          ['a fractional liquidity_days', { liquidity_days: 1.5 }],
          ['a string liquidity_days', { liquidity_days: '3' }],
          ['liquidity_days over the int column bound', { liquidity_days: 2147483648 }],
          ['an unknown kind', { kind: 'bonds' }],
          ['a negative yield_rate', { yield_rate: '-1', yield_period: 'monthly' }],
          ['a yield_rate over 100', { yield_rate: '100.01', yield_period: 'monthly' }],
          ['a yield_rate with 5 decimals', { yield_rate: '1.00001', yield_period: 'monthly' }],
          ['a numeric yield_rate', { yield_rate: 1.5, yield_period: 'monthly' }],
          ['an unknown yield_period', { yield_rate: '1', yield_period: 'daily' }],
          ['an impossible maturity_date', { maturity_date: '2026-02-30' }],
          ['a malformed maturity_date', { maturity_date: '2030/01/15' }],
          ['an unknown field inside investment', { color: 'red' }],
        ],
        assertPristine: (id) => expect(detailsOf(id)).toMatchObject({ kind: null, yieldRate: null, liquidityDays: null }),
      });

      it('answers format errors with VALIDATION_FAILED', async () => {
        const response = await send(app, 'post', `${prefix}/accounts.json`, ALICE, {
          type: 'investment',
          name: uniqueName('Bad'),
          investment: { liquidity_days: -1 },
        }).expect(400);

        expect(response.body.error.code).toBe('VALIDATION_FAILED');
      });

      it('rejects a null investment object', async () => {
        await send(app, 'post', `${prefix}/accounts.json`, ALICE, { type: 'investment', name: uniqueName('Bad'), investment: null })
          .expect(400);
      });

      it('rejects an investment object on regular and debt accounts, on create and PATCH', async () => {
        await send(app, 'post', `${prefix}/accounts.json`, ALICE, { name: uniqueName('Reg'), investment: {} }).expect(400);
        await send(app, 'post', `${prefix}/accounts.json`, ALICE, {
          type: 'debt',
          name: uniqueName('Debt'),
          investment: { kind: 'fund' },
        }).expect(400);

        const regular = await createAccount(app, ALICE, orgId);
        await patch(orgId, regular.id, { investment: { kind: 'fund' } }).expect(400);
        const debt = await createAccount(app, ALICE, orgId, { type: 'debt' });
        await patch(orgId, debt.id, { investment: { kind: 'fund' } }).expect(400);
      });

      it('rejects a debt object on an investment account, on create and PATCH', async () => {
        await send(app, 'post', `${prefix}/accounts.json`, ALICE, {
          type: 'investment',
          name: uniqueName('Inv'),
          debt: { due_day: 1 },
        }).expect(400);

        const created = await createInvestment(orgId);
        await patch(orgId, created.id, { debt: { due_day: 1 } }).expect(400);
      });

      itAcceptsNestedBodies(spec, orgId, {
        cases: [
          ...KINDS.map((kind): [string, Body, Body] => [`kind ${kind}`, { kind }, { kind }]),
          ['yield_rate 0', { yield_rate: '0', yield_period: 'monthly' }, { yield_rate: '0' }],
          ['yield_rate 100', { yield_rate: '100', yield_period: 'yearly' }, { yield_rate: '100' }],
          ['yield_rate with 4 decimals', { yield_rate: '12.3456', yield_period: 'yearly' }, { yield_rate: '12.3456' }],
          ['liquidity_days 0', { liquidity_days: 0 }, { liquidity_days: 0 }],
          ['liquidity_days at the int column bound', { liquidity_days: 2147483647 }, { liquidity_days: 2147483647 }],
          ['a past maturity_date', { maturity_date: '2001-01-01' }, { maturity_date: '2001-01-01' }],
          ['a far-future maturity_date', { maturity_date: '2099-12-31' }, { maturity_date: '2099-12-31' }],
        ],
      });
    });
  });
});

describeRequestLogging({
  title: 'investment accounts request / response logging (e2e)',
  exercise: async (app) => {
    const created = await createAccount(app, ALICE, null, {
      type: 'investment',
      name: 'Secret broker CDB',
      bank_name: 'Secret broker',
      notes: 'secret-note-marker',
      investment: { yield_rate: '7.6543', yield_period: 'yearly', maturity_date: '2031-07-19' },
    });
    await send(app, 'patch', `/bank/accounts/${created.id}.json`, ALICE, { investment: { liquidity_days: 77777 } }).expect(200);
    await send(app, 'get', `/bank/accounts/${created.id}.json`, ALICE).expect(200);
    await send(app, 'patch', `/bank/accounts/${created.id}.json`, ALICE, { opening_balance: '4321.98' }).expect(400);
    await send(app, 'patch', `/bank/accounts/${created.id}.json`, ALICE, { investment: { liquidity_days: -1 } }).expect(400);
  },
  secrets: ['Secret broker', 'secret-note-marker', '7.6543', '2031-07-19', '77777', '4321.98'],
});
