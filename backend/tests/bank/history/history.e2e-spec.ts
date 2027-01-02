import type { INestApplication } from '@nestjs/common';
import { CONTEXTS } from '../../support/bank/bank-e2e.js';
import { ALICE, base, buildBankTestApp, send } from '../../support/bank/build-bank-test-app.js';
import { historyE2e } from '../../support/bank/history/history-e2e.js';
import { isoDay, transactionPath } from '../../support/bank/transactions/transactions-e2e.js';

jest.mock('../../../src/bank/history/history.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-history.query.js'));
jest.mock('../../../src/bank/transactions/ledger.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/transactions/bill-link.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-bill-link.query.js'));
jest.mock('../../../src/bank/transactions/payment-generated.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-payment-generated.query.js'));
jest.mock('../../../src/bank/accounts/account-balances.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/reconciliations/reconciliation.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-reconciliation.query.js'));
jest.mock('../../../src/bank/provider-bills/provider-bills-summary.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-provider-bills-summary.query.js'));
jest.mock('../../../src/bank/transfers/transfer-counterpart.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-transfer-counterpart.query.js'));

// The history route's behaviour: response shape, ranges and derived figures. The arithmetic and
// range rules themselves are covered by the pure specs beside this one.

describe('investment history (e2e)', () => {
  let app: INestApplication;

  const { investment, row, history } = historyE2e(() => app);

  beforeAll(async () => {
    ({ app } = await buildBankTestApp());
  }, 30_000);

  afterAll(async () => {
    await app.close();
  });

  const january = '?from=2026-01-01&to=2026-01-31';

  describe.each(CONTEXTS)('%s', (_context, orgId) => {
    it('answers every key, with the series, gain and return', async () => {
      const id = await investment(orgId);
      await row(orgId, id, '2026-01-01', '1000.00', 'application');
      await row(orgId, id, '2026-01-31', '10.00', 'yield');

      const response = await history(orgId, id, january).expect(200);

      expect(response.body).toStrictEqual({
        currency: 'BRL',
        from: '2026-01-01',
        to: '2026-01-31',
        beginning_balance: '0.00',
        ending_balance: '1010.00',
        net_cash_flow: '1000.00',
        gain: '10.00',
        return_percentage: '1.00',
        return_unavailable_reason: null,
        points: [{ date: '2026-01-01', balance: '1000.00' }, { date: '2026-01-31', balance: '1010.00' }],
      });
    });
  });

  it.each([
    ['JPY', '1000', '10', '0', '1010'],
    ['BRL', '1000.00', '10.00', '0.00', '1010.00'],
    ['BHD', '1000.000', '10.000', '0.000', '1010.000'],
  ])('formats money in %s', async (currency, applied, yielded, zero, total) => {
    const id = await investment(null, { currency });
    await row(null, id, '2026-01-01', applied, 'application');
    await row(null, id, '2026-01-31', yielded, 'yield');

    const { body } = await history(null, id, january).expect(200);

    expect(body).toMatchObject({
      currency, beginning_balance: zero, ending_balance: total, net_cash_flow: applied, gain: yielded,
      points: [{ date: '2026-01-01', balance: applied }, { date: '2026-01-31', balance: total }],
    });
  });

  it('answers nulls and no points for a range ending before the opening date', async () => {
    const id = await investment();

    const { body } = await history(null, id, '?from=2025-01-01&to=2025-12-31').expect(200);

    expect(body).toStrictEqual({
      currency: 'BRL',
      from: null,
      to: null,
      beginning_balance: null,
      ending_balance: null,
      net_cash_flow: null,
      gain: null,
      return_percentage: null,
      return_unavailable_reason: 'before_opening_date',
      points: [],
    });
  });

  it('defaults to inception through the later of today and the latest transaction', async () => {
    const id = await investment();

    expect((await history(null, id).expect(200)).body).toMatchObject({ from: '2026-01-01', to: isoDay(0) });

    await row(null, id, isoDay(1), '1.00');

    expect((await history(null, id).expect(200)).body).toMatchObject({ to: isoDay(1), ending_balance: '1.00' });
  });

  it('accepts a bare request on an account opening tomorrow', async () => {
    const id = await investment(null, { opening_date: isoDay(1) });

    const { body } = await history(null, id).expect(200);

    expect(body).toMatchObject({ from: null, points: [], return_unavailable_reason: 'before_opening_date' });
  });

  it.each([
    ['an unknown parameter', '?page=1'],
    ['a repeated parameter', '?from=2026-01-01&from=2026-01-02'],
    ['an empty from', '?from='],
    ['an empty to', '?to='],
    ['a malformed date', '?from=01/01/2026'],
    ['an impossible date', '?to=2026-02-30'],
    ['a to beyond the limit', `?to=${isoDay(2)}`],
    ['a reversed range', '?from=2026-02-01&to=2026-01-01'],
    ['a from after the default to', `?from=${isoDay(30)}`],
  ])('rejects %s with 400 VALIDATION_FAILED', async (_label, query) => {
    const id = await investment();

    const { body } = await history(null, id, query).expect(400);

    expect(body.error.code).toBe('VALIDATION_FAILED');
  });

  it('accepts a from beyond the ledger limit when to allows it', async () => {
    const id = await investment(null, { opening_date: '2026-01-01' });

    await history(null, id, `?from=${isoDay(1)}&to=${isoDay(1)}`).expect(200);
  });

  it('ignores rows before the opening date and moves with it', async () => {
    const id = await investment();
    await row(null, id, '2025-12-15', '50.00', 'application');
    await row(null, id, '2026-01-10', '100.00', 'application');

    expect((await history(null, id, january).expect(200)).body).toMatchObject({
      beginning_balance: '0.00', ending_balance: '100.00', net_cash_flow: '100.00',
    });

    await send(app, 'patch', `${base(null)}/accounts/${id}.json`, ALICE, { opening_date: '2025-12-01' }).expect(200);

    expect((await history(null, id, '?to=2026-01-31').expect(200)).body).toMatchObject({
      from: '2025-12-01', ending_balance: '150.00', net_cash_flow: '150.00',
    });
  });

  it('reflects a backdated create, edit and delete on the next read', async () => {
    const id = await investment();
    const ending = async () => (await history(null, id, january).expect(200)).body.ending_balance as string;

    const created = await row(null, id, '2026-01-05', '100.00', 'application');
    expect(await ending()).toBe('100.00');

    await send(app, 'patch', transactionPath('/bank', id, created), ALICE, { amount: '40.00' }).expect(200);
    expect(await ending()).toBe('40.00');

    await send(app, 'delete', transactionPath('/bank', id, created), ALICE).expect(204);
    expect(await ending()).toBe('0.00');
  });

  it('reads an archived account, whose writes are rejected', async () => {
    const id = await investment();
    await row(null, id, '2026-01-05', '100.00', 'application');
    await send(app, 'post', `/bank/accounts/${id}/archive.json`, ALICE).expect(200);

    expect((await history(null, id, january).expect(200)).body.ending_balance).toBe('100.00');
    const rejected = await send(app, 'post', `/bank/accounts/${id}/transactions.json`, ALICE, {
      date: '2026-01-06', amount: '1.00', description: 'Row',
    }).expect(409);
    expect(rejected.body.error.code).toBe('ACCOUNT_ARCHIVED');
  });
});
