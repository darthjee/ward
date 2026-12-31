import BankClient from '../../../../../../assets/js/client/bank/BankClient.js';
import { fetchSequence } from '../../../../../support/fetchSequence.js';

describe('BankClient ledger filters', () => {
  let originalFetch;

  beforeEach(() => {
    originalFetch = globalThis.fetch;
    globalThis.fetch = fetchSequence([{ ok: true, status: 200, json: { transactions: [] } }]);
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  function lastPath() {
    return globalThis.fetch.calls.mostRecent().args[0];
  }

  [
    ['Personal', { kind: 'personal' }, ''],
    ['an organization', { kind: 'organization', orgId: 5 }, '/orgs/5'],
  ].forEach(([label, context, prefix]) => {
    describe(`in ${label}`, () => {
      it('lists a filtered ledger page, encoding the values', async () => {
        await BankClient.listTransactions(context, 12, 2, {
          q: ' a b%_&# ', dateFrom: '2026-01-01', dateTo: '2026-01-31',
        });

        expect(lastPath()).toBe(`${prefix}/bank/accounts/12/transactions.json`
          + '?page=2&q=a+b%25_%26%23&date_from=2026-01-01&date_to=2026-01-31');
      });

      it('omits blank filters from the ledger query', async () => {
        await BankClient.listTransactions(context, 12, 2, { q: '  ', dateFrom: '', dateTo: '' });

        expect(lastPath()).toBe(`${prefix}/bank/accounts/12/transactions.json?page=2`);
      });
    });
  });
});
