import type { INestApplication } from '@nestjs/common';
import { BillPayment } from '../../../src/bank/entities/bill-payment.entity.js';
import { type Body, CONTEXTS } from '../../support/bank/bank-e2e.js';
import { billPath, createBill, post, provider, regular, setup } from '../../support/bank/bills/bills.fixtures.js';
import { ALICE, ALICE_ORG, base, BOB, BOB_ORG, buildBankTestApp, NOT_FOUND_BODY, send, withoutTimestamp } from '../../support/bank/build-bank-test-app.js';
import type { InMemoryBankRepos } from '../../support/bank/in-memory/in-memory-bank-repos.js';
import { createOwnerFixtures, NOT_FOUND_CASES, type OwnerFixtures } from '../../support/bank/owner-matrix.js';

jest.mock('../../../src/bank/transactions/ledger.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/accounts/account-balances.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/provider-bills/provider-bills-summary.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-provider-bills-summary.query.js'));

// One-off bill 404s (bills.md, *One-off bills*): recurring ids stay out of the one-off contract, archived providers hide their bills, and path ids answer the uniform 404.

describe('one-off bills - not found (e2e)', () => {
  let app: INestApplication;
  let repos: InMemoryBankRepos;

  beforeAll(async () => {
    ({ app, repos } = await buildBankTestApp());
  }, 30_000);

  afterAll(async () => {
    await app.close();
  });

  describe.each(CONTEXTS)('in the %s context', (_context, orgId) => {
    describe('recurring provider bills stay out of the one-off contract', () => {
      const seedRecurring = async () => {
        const fee = await provider(app, orgId);
        const recurring = await repos.bills.save(Object.assign(repos.bills.create({}), {
          providerAccountId: fee.id,
          payingAccountId: null,
          kind: 'recurring',
          description: fee.name,
          expectedAmount: 20000n,
          dueDate: null,
          dueDay: 5,
          notes: null,
        }));
        const payment = await repos.billPayments.save(Object.assign(new BillPayment(), {
          sourceAccountId: fee.id,
          billId: null,
          providerBillId: recurring.id,
          dueDate: '2026-03-05',
          status: 'skipped',
          paidOn: null,
          amount: null,
          payingAccountId: null,
          paymentTransactionId: null,
          withdrawalTransactionId: null,
          chargeTransactionId: null,
        }));
        return { fee, recurring, payment };
      };

      it('lists one-offs only, with the amount in the body', async () => {
        const { fee, bill } = await createBill(app, orgId);
        await repos.bills.save(Object.assign(repos.bills.create({}), {
          providerAccountId: fee.id,
          payingAccountId: null,
          kind: 'recurring',
          description: 'Rent',
          expectedAmount: 100n,
          dueDay: 5,
          dueDate: null,
          notes: null,
        }));

        const response = await send(app, 'get', `${base(orgId)}/bills.json?provider_account_id=${fee.id}`, ALICE).expect(200);

        expect(response.body.bills.map((row: Body) => [row.id, row.amount])).toEqual([[bill.id, '150.50']]);
      });

      it.each([['kind', 'recurring'], ['due_day', 5], ['charge_frequency', 'monthly'], ['due_month', 3], ['bills_from', '2026-01-01'], ['show_in_calendar', false]])(
        'rejects %s on POST and PATCH with 400',
        async (field, value) => {
          const { body } = await setup(app, orgId);
          const { bill } = await createBill(app, orgId);

          await post(app, orgId, { ...body, [field]: value }).expect(400);
          await send(app, 'patch', billPath(orgId, bill.id), ALICE, { [field]: value }).expect(400);
        },
      );

      it('answers the uniform 404 on GET, PATCH and DELETE of a recurring id, keeping it and its payments', async () => {
        const { recurring, payment } = await seedRecurring();
        const unknown = await send(app, 'get', billPath(orgId, 999999), ALICE).expect(404);

        for (const method of ['get', 'delete'] as const) {
          expect(withoutTimestamp(await send(app, method, billPath(orgId, recurring.id), ALICE).expect(404))).toEqual(withoutTimestamp(unknown));
        }
        const patched = await send(app, 'patch', billPath(orgId, recurring.id), ALICE, { description: 'x' }).expect(404);
        expect(withoutTimestamp(patched)).toEqual(withoutTimestamp(unknown));
        expect(repos.bills.rows.some((row) => row.id === recurring.id)).toBe(true);
        expect(repos.billPayments.rows.some((row) => row.id === payment.id)).toBe(true);
      });

      it('answers 404 when paying or undoing a recurring id through the one-off payment route', async () => {
        const { recurring } = await seedRecurring();
        const path = `${base(orgId)}/bills/${recurring.id}/payment.json`;

        await send(app, 'post', path, ALICE, { status: 'skipped' }).expect(404);
        await send(app, 'delete', path, ALICE).expect(404);
      });
    });

    it('hides the bills of an archived provider (404, and absent from the list)', async () => {
      const { fee, bill } = await createBill(app, orgId);
      await send(app, 'post', `${base(orgId)}/accounts/${fee.id}/archive.json`, ALICE).expect(200);

      expect((await send(app, 'get', billPath(orgId, bill.id), ALICE).expect(404)).body).toEqual(NOT_FOUND_BODY);
      const list = await send(app, 'get', `${base(orgId)}/bills.json?provider_account_id=${fee.id}`, ALICE).expect(200);
      expect(list.body.bills).toEqual([]);
    });
  });

  describe('path ids', () => {
    let fixtures: OwnerFixtures;
    let bills: Record<'alicePersonal' | 'aliceOrg' | 'bobPersonal' | 'bobOrg', number>;

    beforeAll(async () => {
      fixtures = await createOwnerFixtures(app);
      const billOf = async (user: string, orgId: number | null) => {
        const fee = await provider(app, orgId, {}, user);
        const paying = await regular(app, orgId, {}, user);
        return (await post(app, orgId, { provider_account_id: fee.id, paying_account_id: paying.id, due_date: '2026-03-10', amount: '1', description: 'x' }, user)
          .expect(201)).body.id as number;
      };
      bills = {
        alicePersonal: await billOf(ALICE, null),
        aliceOrg: await billOf(ALICE, ALICE_ORG),
        bobPersonal: await billOf(BOB, null),
        bobOrg: await billOf(BOB, BOB_ORG),
      };
    });

    const ROUTES: Array<[string, 'get' | 'patch' | 'delete', Body?]> = [
      ['GET', 'get'],
      ['PATCH', 'patch', { description: 'x' }],
      ['DELETE', 'delete'],
    ];

    describe.each(ROUTES)('%s <base>/bills/:id.json', (_label, method, body) => {
      it.each(NOT_FOUND_CASES)('answers the uniform 404 for $label', async ({ user, admin, orgId, accountId }) => {
        const mapped = accountId({ ...fixtures, ...bills } as unknown as OwnerFixtures);
        const response = await send(app, method, billPath(orgId, mapped), user, body, admin).expect(404);

        expect(response.body).toEqual(NOT_FOUND_BODY);
      });
    });
  });
});
