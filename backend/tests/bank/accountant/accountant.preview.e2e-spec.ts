import type { INestApplication } from '@nestjs/common';
import { accountantE2e, isoDay, OCTOBER, resetBankRows, VALIDATION_FAILED } from '../../support/bank/accountant/accountant.fixtures.js';
import { type Body, CONTEXTS } from '../../support/bank/bank-e2e.js';
import { ALICE, ALICE_ORG, base, BOB, BOB_ORG, buildBankTestApp, createAccount, send } from '../../support/bank/build-bank-test-app.js';
import type { InMemoryBankRepos } from '../../support/bank/in-memory/in-memory-bank-repos.js';
import { ownerKeysIn } from '../../support/bank/owner-matrix.js';

jest.mock('../../../src/bank/transactions/ledger.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/transactions/bill-link.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-bill-link.query.js'));
jest.mock('../../../src/bank/transactions/payment-generated.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-payment-generated.query.js'));
jest.mock('../../../src/bank/accounts/account-balances.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/provider-bills/provider-bills-summary.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-provider-bills-summary.query.js'));
jest.mock('../../../src/bank/accountant/accountant-charges.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-accountant-charges.query.js'));
jest.mock('../../../src/bank/reconciliations/reconciliation.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-reconciliation.query.js'));
jest.mock('../../../src/bank/transfers/transfer-counterpart.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-transfer-counterpart.query.js'));

// The accountant hand-off preview (`GET accountant/charges.json`, docs/agents/modules/bank/provider-expense.md
// and docs/agents/backend/routes/bank.md, plus the decisions of #71), in both owner contexts. The
// real SQL is covered by `accountant-charges.integration-spec.ts`.

describe('accountant hand-off (e2e)', () => {
  let app: INestApplication;
  let repos: InMemoryBankRepos;

  const { createProvider, addTransaction, preview, mark, previewIds } = accountantE2e(() => app, () => repos);

  beforeAll(async () => {
    ({ app, repos } = await buildBankTestApp());
  }, 30_000);

  beforeEach(() => resetBankRows(repos));

  afterAll(async () => {
    await app.close();
  });

  describe.each(CONTEXTS)('in the %s context', (_context, orgId) => {
    const otherContext = orgId === null ? ALICE_ORG : null;

    describe('preview', () => {
      it('returns only the charges of the owner\'s for_accountant provider accounts, ordered by date then id', async () => {
        const flagged = await createProvider(orgId);
        const archived = await createProvider(orgId);
        const unflagged = await createProvider(orgId, { provider_expense: { for_accountant: false } });
        const regular = (await createAccount(app, ALICE, orgId, { opening_date: '2026-01-01' })).id;

        const late = await addTransaction(orgId, flagged, '-30.00', '2026-10-20');
        const first = await addTransaction(orgId, flagged, '-10.00', '2026-10-05');
        const second = await addTransaction(orgId, archived, '-20.00', '2026-10-05');
        await addTransaction(orgId, flagged, '50.00', '2026-10-06');
        await addTransaction(orgId, unflagged, '-40.00', '2026-10-07');
        await addTransaction(orgId, regular, '-50.00', '2026-10-08');
        await addTransaction(orgId, flagged, '-60.00', '2026-11-01');
        await addTransaction(orgId, flagged, '-70.00', '2026-09-30');
        await addTransaction(otherContext, await createProvider(otherContext), '-80.00', '2026-10-09');
        await addTransaction(null, await createProvider(null, {}, BOB), '-90.00', '2026-10-09', BOB);
        await addTransaction(BOB_ORG, await createProvider(BOB_ORG, {}, BOB), '-95.00', '2026-10-09', BOB);
        await send(app, 'post', `${base(orgId)}/accounts/${archived}/archive.json`, ALICE).expect(200);

        expect(await previewIds(orgId)).toEqual([first, second, late]);
      });

      it('includes charges dated before the account\'s opening_date', async () => {
        const account = await createProvider(orgId, { opening_date: '2026-10-20' });
        const early = await addTransaction(orgId, account, '-10.00', '2026-10-02');

        expect(await previewIds(orgId)).toEqual([early]);
      });

      it('answers the envelope with the nested five-field account and no owner fields', async () => {
        const account = await createProvider(orgId, {
          name: 'Vivo Fibra',
          account_number: '12345-6',
          provider_expense: { provider_tax_id: '02.558.157/0001-62' },
        });
        const id = await addTransaction(orgId, account, '-129.90');

        const response = await preview(orgId, OCTOBER).expect(200);

        expect(response.body).toEqual({
          charges: [{
            id,
            date: '2026-10-05',
            description: 'Charge',
            amount: '-129.90',
            sent_to_accountant_at: null,
            account: { id: account, name: 'Vivo Fibra', bank_name: 'Vivo', provider_tax_id: '02.558.157/0001-62', currency: 'BRL' },
          }],
        });
        expect(ownerKeysIn(response.body)).toEqual([]);
      });

      it('carries each row\'s own currency (mixed currencies)', async () => {
        const brl = await createProvider(orgId);
        const jpy = await createProvider(orgId, { currency: 'JPY' });
        await addTransaction(orgId, brl, '-10.50', '2026-10-01');
        await addTransaction(orgId, jpy, '-500', '2026-10-02');

        const { body } = await preview(orgId, OCTOBER).expect(200);

        expect(body.charges.map((row: Body) => [row.amount, (row.account as Body).currency])).toEqual([
          ['-10.50', 'BRL'],
          ['-500', 'JPY'],
        ]);
      });

      it('hides sent charges by default and shows them with include_sent=true', async () => {
        const account = await createProvider(orgId);
        const sent = await addTransaction(orgId, account, '-10.00', '2026-10-01');
        const unsent = await addTransaction(orgId, account, '-20.00', '2026-10-02');
        await mark(orgId, 'sent', { transaction_ids: [sent] }).expect(200);

        expect(await previewIds(orgId)).toEqual([unsent]);
        expect(await previewIds(orgId, `${OCTOBER}&include_sent=false`)).toEqual([unsent]);
        const { body } = await preview(orgId, `${OCTOBER}&include_sent=true`).expect(200);
        expect(body.charges.map((row: Body) => row.id)).toEqual([sent, unsent]);
        expect(body.charges[0].sent_to_accountant_at).toEqual(expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/));
      });

      it('answers an empty list for an empty range', async () => {
        await createProvider(orgId);

        await expect(preview(orgId, OCTOBER).expect(200)).resolves.toMatchObject({ body: { charges: [] } });
      });

      it.each([
        ['a single day (from == to)', 'from=2026-10-05&to=2026-10-05'],
        ['exactly 366 days', 'from=2025-01-01&to=2026-01-02'],
        ['to = UTC today + 1 day', `from=${isoDay(-1)}&to=${isoDay(1)}`],
        ['an unknown parameter (ignored)', `${OCTOBER}&color=red`],
      ])('accepts %s', async (_label, query) => {
        await preview(orgId, query).expect(200);
      });

      it.each([
        ['a missing from', 'to=2026-10-31'],
        ['a missing to', 'from=2026-10-01'],
        ['a malformed from', 'from=10/01/2026&to=2026-10-31'],
        ['an impossible to', 'from=2026-02-01&to=2026-02-30'],
        ['a future date', `from=${isoDay(-1)}&to=${isoDay(2)}`],
        ['from after to', 'from=2026-10-02&to=2026-10-01'],
        ['a range over 366 days (367)', 'from=2025-01-01&to=2026-01-03'],
        ['include_sent=1', `${OCTOBER}&include_sent=1`],
        ['include_sent=yes', `${OCTOBER}&include_sent=yes`],
        ['a repeated from', `${OCTOBER}&from=2026-10-02`],
        ['a repeated include_sent', `${OCTOBER}&include_sent=true&include_sent=false`],
      ])('answers 400 VALIDATION_FAILED on %s', async (_label, query) => {
        const response = await preview(orgId, query).expect(400);

        expect(response.body.error).toMatchObject(VALIDATION_FAILED);
      });

      it('answers 400 above 1000 charges ("narrow the range"), and accepts exactly 1000', async () => {
        const account = await createProvider(orgId);
        const pushCharges = (count: number) => {
          for (let i = 0; i < count; i++) {
            const row = repos.transactions.create({ accountId: account, date: '2026-10-05', amount: -1n, description: 'Bulk', notes: null });
            row.id = 100000 + repos.transactions.rows.length;
            repos.transactions.rows.push(row);
          }
        };
        pushCharges(1000);
        await preview(orgId, OCTOBER).expect(200);

        pushCharges(1);
        const response = await preview(orgId, OCTOBER).expect(400);

        expect(response.body.error).toEqual({ code: 'VALIDATION_FAILED', message: expect.stringContaining('narrow the range') });
      });

      it('sends X-Cache-Allow and the user-scoped Cache-Control', async () => {
        const response = await preview(orgId, OCTOBER).expect(200);

        expect(response.headers['x-cache-allow']).toBe('true');
        expect(response.headers['x-skip-cache']).toBeUndefined();
        expect(response.headers['cache-control']).toBe('private, no-store');
      });
    });
  });
});
