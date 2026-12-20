import type { INestApplication } from '@nestjs/common';
import { type Body, CONTEXTS, uniqueName } from '../../support/bank/bank-e2e.js';
import { ALICE, base, BOB, buildBankTestApp, createAccount, NOT_FOUND_BODY, send, withoutTimestamp } from '../../support/bank/build-bank-test-app.js';
import type { InMemoryBankRepos } from '../../support/bank/in-memory/in-memory-bank-repos.js';
import { billPath, code, oneOff, providerBillsClient, recurring } from '../../support/bank/provider-bills/provider-bills-e2e.js';

jest.mock('../../../src/bank/transactions/ledger.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/accounts/account-balances.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/provider-bills/provider-bills-summary.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-provider-bills-summary.query.js'));

// `provider-bills` updates (docs/agents/specs/split-provider/api/provider-bills.md): edits, moves
// between providers, and the name and limit conflicts.

describe('provider-bills - update (e2e)', () => {
  let app: INestApplication;
  let repos: InMemoryBankRepos;
  const { provider, regular, post, addPayment, archive } = providerBillsClient(() => ({ app, repos }));

  beforeAll(async () => {
    ({ app, repos } = await buildBankTestApp());
  }, 30_000);

  afterAll(async () => {
    await app.close();
  });

  describe.each(CONTEXTS)('in the %s context', (_context, orgId) => {
    describe('update', () => {
      it('edits a recurring bill, including the schedule with paid payments', async () => {
        const fee = await provider(orgId);
        const bill = (await post(orgId, fee.id, recurring('Rent')).expect(201)).body;
        await addPayment(fee.id, { providerBillId: bill.id }, 'paid');

        const patched = await send(app, 'patch', billPath(orgId, bill.id), ALICE, {
          description: ' Rent 2 ', due_day: 9, expected_amount: '5', notes: 'x', charge_frequency: 'yearly', due_month: 4, show_in_calendar: false,
        }).expect(200);

        expect(patched.body).toMatchObject({
          description: 'Rent 2', due_day: 9, expected_amount: '5.00', notes: 'x', charge_frequency: 'yearly', due_month: 4, show_in_calendar: false,
        });
        expect(patched.headers['x-skip-cache']).toBe('true');
        expect(patched.headers['x-cache-invalidate']).toBe(base(orgId));
        const cleared = await send(app, 'patch', billPath(orgId, bill.id), ALICE, { expected_amount: null, notes: null }).expect(200);
        expect(cleared.body).toMatchObject({ expected_amount: null, notes: null });
      });

      it('locks the provider row before the bill row on every recurring update, and only the bill for a one-off', async () => {
        const fee = await provider(orgId);
        const rec = (await post(orgId, fee.id, recurring('Rent')).expect(201)).body;
        const single = (await post(orgId, fee.id, oneOff('Fine')).expect(201)).body;
        const log: string[] = [];
        const accountFind = repos.accounts.findOne;
        const billFind = repos.bills.findOne;

        repos.accounts.findOne = (async (options: Parameters<typeof accountFind>[0]) => {
          if (options.lock) log.push('provider');
          return accountFind(options);
        }) as typeof accountFind;
        repos.bills.findOne = (async (options: Parameters<typeof billFind>[0]) => {
          if (options.lock) log.push('bill');
          return billFind(options);
        }) as typeof billFind;

        await send(app, 'patch', billPath(orgId, rec.id), ALICE, { notes: 'x' }).expect(200);
        expect(log).toEqual(['provider', 'bill']);

        log.length = 0;
        await send(app, 'patch', billPath(orgId, single.id), ALICE, { notes: 'x' }).expect(200);
        expect(log).toEqual(['bill']);
      });

      it('validates the merged state with 400', async () => {
        const fee = await provider(orgId);
        const rec = (await post(orgId, fee.id, recurring('Rent')).expect(201)).body;
        const single = (await post(orgId, fee.id, oneOff('Fine')).expect(201)).body;

        for (const [id, body] of [
          [rec.id, { charge_frequency: 'yearly' }],
          [rec.id, { due_date: '2026-01-01' }],
          [rec.id, { due_day: null }],
          [single.id, { due_day: 4 }],
          [single.id, { expected_amount: null }],
          [single.id, { expected_amount: '0' }],
          [single.id, { due_date: null }],
          [single.id, { id: 3 }],
        ] as Array<[number, Body]>) {
          await send(app, 'patch', billPath(orgId, id), ALICE, body).expect(400);
        }
      });

      it('answers 409 KIND_LOCKED for a different kind, and accepts the same one', async () => {
        const fee = await provider(orgId);
        const rec = (await post(orgId, fee.id, recurring('Rent')).expect(201)).body;

        expect(code(await send(app, 'patch', billPath(orgId, rec.id), ALICE, { kind: 'one_off' }).expect(409))).toBe('PROVIDER_BILL_KIND_LOCKED');
        await send(app, 'patch', billPath(orgId, rec.id), ALICE, { kind: 'recurring' }).expect(200);
      });

      it('answers 409 PROVIDER_LOCKED before resolving the target', async () => {
        const fee = await provider(orgId);
        const other = await provider(orgId);
        const bobs = await provider(null, {}, BOB);
        const rec = (await post(orgId, fee.id, recurring('Rent')).expect(201)).body;

        for (const target of [other.id, bobs.id, 999999]) {
          const response = await send(app, 'patch', billPath(orgId, rec.id), ALICE, { provider_account_id: target }).expect(409);
          expect(code(response)).toBe('PROVIDER_BILL_PROVIDER_LOCKED');
        }
        await send(app, 'patch', billPath(orgId, rec.id), ALICE, { provider_account_id: fee.id }).expect(200);
      });

      it('moves a one-off to another provider and its payment row follows', async () => {
        const fee = await provider(orgId);
        const target = await provider(orgId);
        const single = (await post(orgId, fee.id, oneOff('Fine')).expect(201)).body;
        const payment = await addPayment(fee.id, { billId: single.id }, 'skipped');

        const moved = await send(app, 'patch', billPath(orgId, single.id), ALICE, { provider_account_id: target.id, due_date: '2026-04-01' }).expect(200);

        expect(moved.body).toMatchObject({ provider_account_id: target.id, due_date: '2026-04-01' });
        expect(repos.billPayments.rows.find((row) => row.id === payment.id)).toMatchObject({ sourceAccountId: target.id, dueDate: '2026-04-01' });
      });

      it('applies the move rules to the target', async () => {
        const fee = await provider(orgId);
        const usd = await provider(orgId, { currency: 'USD' });
        const archived = await provider(orgId);
        const bobs = await provider(null, {}, BOB);
        const debt = await createAccount(app, ALICE, orgId, { type: 'debt', name: uniqueName('Loan') });
        const single = (await post(orgId, fee.id, oneOff('Fine')).expect(201)).body;
        await archive(orgId, archived.id);
        const move = (target: number) => send(app, 'patch', billPath(orgId, single.id), ALICE, { provider_account_id: target });

        expect(code(await move(usd.id).expect(422))).toBe('CURRENCY_MISMATCH');
        expect(code(await move(archived.id).expect(409))).toBe('ACCOUNT_ARCHIVED');
        for (const target of [999999, bobs.id, debt.id]) {
          expect(withoutTimestamp(await move(target).expect(404))).toEqual(withoutTimestamp({ body: NOT_FOUND_BODY } as never));
        }
      });

      it('refuses to move a paid one-off, but still edits it in place', async () => {
        const fee = await provider(orgId);
        const target = await provider(orgId);
        const single = (await post(orgId, fee.id, oneOff('Fine')).expect(201)).body;
        await addPayment(fee.id, { billId: single.id }, 'paid');

        const moved = await send(app, 'patch', billPath(orgId, single.id), ALICE, { provider_account_id: target.id }).expect(409);

        expect(code(moved)).toBe('PROVIDER_BILL_PAID');
        await send(app, 'patch', billPath(orgId, single.id), ALICE, { notes: 'ok' }).expect(200);
      });

      it('re-checks the paying account against the target when moving', async () => {
        const fee = await provider(orgId);
        const target = await provider(orgId);
        const paying = await regular(orgId);
        const single = (await post(orgId, fee.id, oneOff('Fine', { paying_account_id: paying.id })).expect(201)).body;

        await send(app, 'patch', billPath(orgId, single.id), ALICE, { provider_account_id: target.id }).expect(200);
        expect(code(await send(app, 'patch', billPath(orgId, single.id), ALICE, { paying_account_id: 999999 }).expect(422))).toBe('ACCOUNT_NOT_FOUND');
        await archive(orgId, paying.id);
        expect(code(await send(app, 'patch', billPath(orgId, single.id), ALICE, { provider_account_id: fee.id }).expect(422))).toBe('ACCOUNT_NOT_FOUND');
      });
    });

    describe('name and limit conflicts', () => {
      it('answers 409 NAME_TAKEN case- and accent-insensitively, on create and on rename', async () => {
        const fee = await provider(orgId);
        const other = await provider(orgId);
        await post(orgId, fee.id, recurring('Água')).expect(201);
        const second = (await post(orgId, fee.id, recurring('Luz')).expect(201)).body;

        expect(code(await post(orgId, fee.id, recurring(' agua ')).expect(409))).toBe('PROVIDER_BILL_NAME_TAKEN');
        expect(code(await send(app, 'patch', billPath(orgId, second.id), ALICE, { description: 'ÁGUA' }).expect(409))).toBe('PROVIDER_BILL_NAME_TAKEN');
        await send(app, 'patch', billPath(orgId, second.id), ALICE, { description: 'LUZ' }).expect(200);
        await post(orgId, other.id, recurring('agua')).expect(201);
      });

      it('lets one-offs repeat a description and share one with a recurring bill', async () => {
        const fee = await provider(orgId);
        await post(orgId, fee.id, recurring('Rent')).expect(201);
        await post(orgId, fee.id, oneOff('Rent')).expect(201);
        await post(orgId, fee.id, oneOff('Rent')).expect(201);
      });

      it('answers 409 PROVIDER_BILL_LIMIT on the 51st recurring bill, but still takes one-offs', async () => {
        const fee = await provider(orgId);
        for (let i = 0; i < 50; i += 1) {
          await post(orgId, fee.id, recurring(`bill ${i}`)).expect(201);
        }

        expect(code(await post(orgId, fee.id, recurring('one more')).expect(409))).toBe('PROVIDER_BILL_LIMIT');
        await post(orgId, fee.id, oneOff('fine')).expect(201);
      });

      it('maps a unique-key violation raised by the write to NAME_TAKEN', async () => {
        const fee = await provider(orgId);
        await post(orgId, fee.id, recurring('Rent')).expect(201);
        const original = repos.bills.rows.slice();
        const spy = jest.spyOn(repos.bills, 'find').mockResolvedValueOnce([]);

        expect(code(await post(orgId, fee.id, recurring('rent')).expect(409))).toBe('PROVIDER_BILL_NAME_TAKEN');
        spy.mockRestore();
        expect(repos.bills.rows).toHaveLength(original.length);
      });
    });
  });
});
