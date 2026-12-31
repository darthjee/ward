import BankClient from '../../../../../../assets/js/client/bank/BankClient.js';
import { fetchSequence } from '../../../../../support/fetchSequence.js';

const CONTEXTS = [
  ['Personal', { kind: 'personal' }, ''],
  ['an organization', { kind: 'organization', orgId: 5 }, '/orgs/5'],
];

const ACCOUNT_ATTRS = {
  name: 'Visa',
  bank_name: 'Issuer',
  currency: 'BRL',
  opening_date: '2026-01-01',
  opening_balance: '0',
  notes: null,
};

const CARD_ATTRS = {
  closing_day: 3,
  due_day: 10,
  bills_from: '2026-01-01',
  show_in_calendar: true,
  paying_account_id: null,
};

const FORBIDDEN = {
  user_id: 1, organization_id: 5, type: 'regular', id: 9, balance: '1',
};

describe('BankClient (credit cards)', () => {
  let originalFetch;

  beforeEach(() => {
    originalFetch = globalThis.fetch;
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  function stub(json = {}, status = 200) {
    globalThis.fetch = fetchSequence([{ ok: true, status, json }]);
  }

  function lastCall() {
    const [path, options] = globalThis.fetch.calls.mostRecent().args;

    return { path, method: options.method, body: 'body' in options ? JSON.parse(options.body) : undefined };
  }

  CONTEXTS.forEach(([label, context, prefix]) => {
    describe(`in ${label}`, () => {
      it('lists credit cards', async () => {
        stub([{ id: 3 }]);

        expect(await BankClient.listCreditCards(context, { archived: true })).toEqual([{ id: 3 }]);
        expect(lastCall()).toEqual({
          path: `${prefix}/bank/accounts.json?type=credit_card&archived=true`, method: 'GET', body: undefined,
        });
      });

      it('lists only non-archived cards by default', async () => {
        stub([]);
        await BankClient.listCreditCards(context);

        expect(lastCall().path).toEqual(`${prefix}/bank/accounts.json?type=credit_card&archived=false`);
      });

      it('creates a card with type credit_card and a whitelisted nested object', async () => {
        stub({ id: 3 }, 201);
        await BankClient.createCreditCard(context, {
          ...ACCOUNT_ATTRS, ...FORBIDDEN, credit_card: { ...CARD_ATTRS, paying_account: { id: 1 } },
        });

        expect(lastCall()).toEqual({
          path: `${prefix}/bank/accounts.json`,
          method: 'POST',
          body: { ...ACCOUNT_ATTRS, type: 'credit_card', credit_card: CARD_ATTRS },
        });
      });

      it('updates a card without the type, owner fields or paying_account', async () => {
        stub({ id: 3 });
        await BankClient.updateCreditCard(context, 3, {
          name: 'Visa', ...FORBIDDEN, credit_card: { closing_day: null, due_day: null, paying_account: null },
        });

        expect(lastCall()).toEqual({
          path: `${prefix}/bank/accounts/3.json`,
          method: 'PATCH',
          body: { name: 'Visa', credit_card: { closing_day: null, due_day: null } },
        });
      });

      it('strips credit_card from the generic account calls', async () => {
        stub({ id: 12 });
        await BankClient.updateAccount(context, 12, { name: 'Main', credit_card: CARD_ATTRS });

        expect(lastCall().body).toEqual({ name: 'Main' });
      });
    });
  });
});
