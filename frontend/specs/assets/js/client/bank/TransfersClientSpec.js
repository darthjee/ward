import TransfersClient from '../../../../../assets/js/client/bank/TransfersClient.js';
import BankClient from '../../../../../assets/js/client/bank/BankClient.js';
import { fetchSequence } from '../../../../support/fetchSequence.js';

const CONTEXTS = [
  ['Personal', { kind: 'personal' }, ''],
  ['an organization', { kind: 'organization', orgId: 5 }, '/orgs/5'],
];

const FORBIDDEN = { id: 9, account_id: 3, source_account_id: 3, user_id: 1, organization_id: 5 };
const TRANSFER = { destination_account_id: 4, amount: '10.50', date: '2026-03-31' };

describe('TransfersClient', () => {
  let originalFetch;

  beforeEach(() => {
    originalFetch = globalThis.fetch;
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  function stub(json = {}) {
    globalThis.fetch = fetchSequence([{ ok: true, status: 200, json }]);
  }

  function lastCall() {
    const [path, options] = globalThis.fetch.calls.mostRecent().args;

    return { path, method: options.method, body: options.body && JSON.parse(options.body) };
  }

  async function sentBody(attrs) {
    stub();
    await TransfersClient.createTransfer({ kind: 'personal' }, 3, attrs);

    return lastCall().body;
  }

  CONTEXTS.forEach(([label, context, prefix]) => {
    it(`posts a transfer on the source account in ${label}`, async () => {
      stub();
      await TransfersClient.createTransfer(context, 3, TRANSFER);

      expect(lastCall()).toEqual({ path: `${prefix}/bank/accounts/3/transfers.json`, method: 'POST', body: TRANSFER });
    });
  });

  it('sends only whitelisted fields', async () => {
    expect(await sentBody({ ...TRANSFER, ...FORBIDDEN })).toEqual(TRANSFER);
  });

  it('omits an empty description and notes', async () => {
    expect(await sentBody({ ...TRANSFER, description: '', notes: '' })).toEqual(TRANSFER);
  });

  it('omits a blank description and notes', async () => {
    expect(await sentBody({ ...TRANSFER, description: '   ', notes: ' \n ' })).toEqual(TRANSFER);
  });

  it('omits a missing description and notes', async () => {
    expect(await sentBody({ ...TRANSFER, description: undefined, notes: undefined })).toEqual(TRANSFER);
  });

  it('keeps a non-empty description and notes, trimmed', async () => {
    expect(await sentBody({ ...TRANSFER, description: '  Rent  ', notes: ' March ' }))
      .toEqual({ ...TRANSFER, description: 'Rent', notes: 'March' });
  });

  it('resolves the parsed response', async () => {
    stub({ transfer: { id: 1 } });

    expect(await TransfersClient.createTransfer({ kind: 'personal' }, 3, TRANSFER)).toEqual({ transfer: { id: 1 } });
  });

  it('createTransfer is exposed through BankClient', () => {
    expect(BankClient.createTransfer).toBe(TransfersClient.createTransfer);
  });

  describe('.linkTransfer', () => {
    CONTEXTS.forEach(([label, context, prefix]) => {
      it(`posts the counterpart id on the transaction's transfer in ${label}`, async () => {
        stub({ transfer: { id: 1 } });
        await TransfersClient.linkTransfer(context, 3, 7, 11);

        expect(lastCall()).toEqual({
          path: `${prefix}/bank/accounts/3/transactions/7/transfer.json`,
          method: 'POST',
          body: { counterpart_transaction_id: 11 },
        });
      });
    });

    it('resolves the created transfer', async () => {
      stub({ transfer: { id: 1, source: {}, destination: {} } });

      expect(await TransfersClient.linkTransfer({ kind: 'personal' }, 3, 7, 11))
        .toEqual({ transfer: { id: 1, source: {}, destination: {} } });
    });

    it('is exposed through BankClient', () => {
      expect(BankClient.linkTransfer).toBe(TransfersClient.linkTransfer);
    });
  });

  describe('.unlinkTransfer', () => {
    CONTEXTS.forEach(([label, context, prefix]) => {
      it(`deletes the transaction's transfer in ${label}`, async () => {
        globalThis.fetch = fetchSequence([{ ok: true, status: 204 }]);
        await TransfersClient.unlinkTransfer(context, 3, 7);

        expect(lastCall()).toEqual({
          path: `${prefix}/bank/accounts/3/transactions/7/transfer.json`, method: 'DELETE', body: undefined,
        });
      });
    });

    it('resolves an empty object on 204', async () => {
      globalThis.fetch = fetchSequence([{ ok: true, status: 204 }]);

      expect(await TransfersClient.unlinkTransfer({ kind: 'personal' }, 3, 7)).toEqual({});
    });

    it('is exposed through BankClient', () => {
      expect(BankClient.unlinkTransfer).toBe(TransfersClient.unlinkTransfer);
    });
  });
});
