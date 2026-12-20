import type { INestApplication } from '@nestjs/common';
import { describeRequestLogging } from '../../support/bank/account-types/account-type-e2e.js';
import { itAcceptsNestedBodies, itRejectsNestedBodies } from '../../support/bank/account-types/account-type-validation.js';
import { debtSpec } from '../../support/bank/account-types/debt-accounts.fixtures.js';
import { CONTEXTS, uniqueName } from '../../support/bank/bank-e2e.js';
import { ALICE, base, buildBankTestApp, createAccount, send } from '../../support/bank/build-bank-test-app.js';
import type { InMemoryBankRepos } from '../../support/bank/in-memory/in-memory-bank-repos.js';

jest.mock('../../../src/bank/transactions/ledger.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/accounts/account-balances.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/provider-bills/provider-bills-summary.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-provider-bills-summary.query.js'));
jest.mock('../../../src/bank/transfers/transfer-counterpart.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-transfer-counterpart.query.js'));

// Debt accounts: the validation of the nested `debt` object, on create and PATCH, in both owner
// contexts; and the request / response logging guard.

describe('debt accounts (e2e)', () => {
  let app: INestApplication;
  let repos: InMemoryBankRepos;

  const spec = debtSpec(() => app, () => repos);
  const { create: createDebt, patch, detailsOf } = spec;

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
          ['interest_rate without interest_period', { interest_rate: '1.5' }],
          ['interest_period without interest_rate', { interest_period: 'monthly' }],
          ['yearly without due_month', { instalment_frequency: 'yearly' }],
          ['due_month with monthly', { due_month: 3 }],
          ['due_day 0', { due_day: 0 }],
          ['due_day 32', { due_day: 32 }],
          ['due_month 0', { instalment_frequency: 'yearly', due_month: 0 }],
          ['due_month 13', { instalment_frequency: 'yearly', due_month: 13 }],
          ['instalment_count 0', { instalment_count: 0 }],
          ['instalment_count over the int column bound', { instalment_count: 2147483648 }],
          ['instalment_amount 0', { instalment_amount: '0' }],
          ['a negative instalment_amount', { instalment_amount: '-5.00' }],
          ['an instalment_amount over the bound', { instalment_amount: '100000000000.01' }],
          ['an instalment_amount with too many decimals', { instalment_amount: '5.001' }],
          ['a negative interest_rate', { interest_rate: '-1', interest_period: 'monthly' }],
          ['an interest_rate over 100', { interest_rate: '100.01', interest_period: 'monthly' }],
          ['an interest_rate with 5 decimals', { interest_rate: '1.00001', interest_period: 'monthly' }],
          ['an unknown field inside debt', { color: 'red' }],
          ['a null instalment_frequency', { instalment_frequency: null }],
        ],
        assertPristine: (id) => expect(detailsOf(id)).toMatchObject({ dueDay: null, instalmentAmount: null, interestRate: null }),
      });

      it('answers an instalment_count over the int column bound with VALIDATION_FAILED, on create and PATCH', async () => {
        const debt = { instalment_count: 2147483648 };
        const createRes = await send(app, 'post', `${prefix}/accounts.json`, ALICE, { type: 'debt', name: uniqueName('Big'), debt })
          .expect(400);
        expect(createRes.body.error.code).toBe('VALIDATION_FAILED');

        const created = await createDebt(orgId);
        const patchRes = await patch(orgId, created.id, { debt }).expect(400);
        expect(patchRes.body.error.code).toBe('VALIDATION_FAILED');
      });

      it('rejects a debt object on a regular account, on create and PATCH', async () => {
        await send(app, 'post', `${prefix}/accounts.json`, ALICE, { name: uniqueName('Reg'), debt: {} }).expect(400);
        await send(app, 'post', `${prefix}/accounts.json`, ALICE, {
          type: 'regular',
          name: uniqueName('Reg'),
          debt: { due_day: 1 },
        }).expect(400);

        const regular = await createAccount(app, ALICE, orgId);
        await patch(orgId, regular.id, { debt: { due_day: 1 } }).expect(400);
      });

      itAcceptsNestedBodies(spec, orgId, {
        cases: [
          ['due_day 1 and instalment_count 1', { due_day: 1, instalment_count: 1 }, { due_day: 1, instalment_count: 1 }],
          ['due_day 31', { due_day: 31 }, { due_day: 31 }],
          ['due_month 1', { instalment_frequency: 'yearly', due_month: 1 }, { due_month: 1 }],
          ['due_month 12', { instalment_frequency: 'yearly', due_month: 12 }, { due_month: 12 }],
          ['interest_rate 0', { interest_rate: '0', interest_period: 'monthly' }, { interest_rate: '0' }],
          ['interest_rate 100', { interest_rate: '100', interest_period: 'yearly' }, { interest_rate: '100' }],
          ['interest_rate with 4 decimals', { interest_rate: '12.3456', interest_period: 'yearly' }, { interest_rate: '12.3456' }],
          ['the amount bound', { instalment_amount: '100000000000.00' }, { instalment_amount: '100000000000.00' }],
          ['instalment_count at the int column bound', { instalment_count: 2147483647 }, { instalment_count: 2147483647 }],
        ],
      });
    });
  });
});

describeRequestLogging({
  title: 'debt accounts request / response logging (e2e)',
  exercise: async (app) => {
    const created = await createAccount(app, ALICE, null, {
      type: 'debt',
      name: 'Secret creditor loan',
      notes: 'secret-note-marker',
      debt: { instalment_amount: '4321.98', interest_rate: '7.6543', interest_period: 'yearly' },
    });
    await send(app, 'patch', `/bank/accounts/${created.id}.json`, ALICE, { debt: { instalment_count: 77 } }).expect(200);
    await send(app, 'get', `/bank/accounts/${created.id}.json`, ALICE).expect(200);
    await send(app, 'patch', `/bank/accounts/${created.id}.json`, ALICE, { debt: { due_day: 99 } }).expect(400);
  },
  secrets: ['Secret creditor loan', 'secret-note-marker', '4321.98', '7.6543'],
});
