import type { INestApplication } from '@nestjs/common';
import { ALICE, base, buildBankTestApp, send, withoutTimestamp } from '../../support/bank/build-bank-test-app.js';
import type { InMemoryBankRepos } from '../../support/bank/in-memory/in-memory-bank-repos.js';
import { createOwnerFixtures, NOT_FOUND_CASES, type OwnerFixtures } from '../../support/bank/owner-matrix.js';
import { transactionPath } from '../../support/bank/transactions/transactions-e2e.js';

jest.mock('../../../src/bank/transactions/ledger.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/transactions/bill-link.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-bill-link.query.js'));
jest.mock('../../../src/bank/transactions/payment-generated.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-payment-generated.query.js'));
jest.mock('../../../src/bank/accounts/account-balances.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/reconciliations/reconciliation.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-reconciliation.query.js'));
jest.mock('../../../src/bank/provider-bills/provider-bills-summary.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-provider-bills-summary.query.js'));
jest.mock('../../../src/bank/transfers/transfer-counterpart.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-transfer-counterpart.query.js'));

type Method = 'get' | 'post' | 'patch' | 'delete';
type TransactionKey = keyof OwnerFixtures['transactions'];

const TRANSACTION_ROUTES: Array<[string, Method, boolean, object?]> = [
  ['GET ledger', 'get', false],
  ['POST', 'post', false, { date: '2026-01-03', amount: '1.00', description: 'x' }],
  ['PATCH', 'patch', true, { notes: 'x' }],
  ['DELETE', 'delete', true],
];

describe('bank transaction routes (e2e)', () => {
  let app: INestApplication;
  let repos: InMemoryBankRepos;

  beforeAll(async () => {
    ({ app, repos } = await buildBankTestApp());
  }, 30_000);

  afterAll(async () => {
    await app.close();
  });

  describe('uniform 404', () => {
    let fixtures: OwnerFixtures;
    let reference: object;

    beforeAll(async () => {
      fixtures = await createOwnerFixtures(app);
      reference = withoutTimestamp(await send(app, 'get', transactionPath('/bank', 999999), ALICE).expect(404));
    });

    const keyOf = (accountId: number | string, f: OwnerFixtures): TransactionKey | undefined =>
      (Object.keys(f.transactions) as TransactionKey[]).find((key) => f[key] === accountId);

    describe.each(TRANSACTION_ROUTES)('%s', (_route, method, needsTransaction, body) => {
      it.each(NOT_FOUND_CASES.map((matrixCase) => [matrixCase.label, matrixCase]))(
        'answers the identical 404 for %s',
        async (_label, { user, admin, orgId, accountId }) => {
          const account = accountId(fixtures);
          const key = keyOf(account, fixtures);
          const transactionId = needsTransaction ? (key ? fixtures.transactions[key] : 1) : undefined;

          const response = await send(app, method, transactionPath(base(orgId), account, transactionId), user, body, admin);

          expect(response.status).toBe(404);
          expect(withoutTimestamp(response)).toEqual(reference);
        },
      );
    });

    it.each([
      ['a transaction of another account of the same owner', (f: OwnerFixtures) => f.transactions.bobPersonal],
      ['an unknown transaction', () => 999999],
      ['a non-numeric transaction id', () => 'abc'],
    ])('answers the identical 404 for %s', async (_label, transactionId) => {
      const path = transactionPath('/bank', fixtures.alicePersonal, transactionId(fixtures));
      const patch = await send(app, 'patch', path, ALICE, { notes: 'x' });
      const remove = await send(app, 'delete', path, ALICE);

      [patch, remove].forEach((response) => {
        expect(response.status).toBe(404);
        expect(withoutTimestamp(response)).toEqual(reference);
      });
    });

    it('never moved or deleted a fixture transaction', () => {
      Object.values(fixtures.transactions).forEach((id) => {
        expect(repos.transactions.rows.find((row) => row.id === id)).toMatchObject({ notes: null });
      });
    });
  });
});
