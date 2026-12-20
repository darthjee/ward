import React from 'react';
import useTransferDestinations, {
  buildTransferDestinationsLoad, isEmpty,
} from '../../../../../../../../../assets/js/components/resources/bank/common/transfers/hooks/useTransferDestinations.js';
import BankClient from '../../../../../../../../../assets/js/client/bank/BankClient.js';
import ApiError from '../../../../../../../../../assets/js/client/api/ApiError.js';
import { renderedOutput } from '../../../../../../../../support/renderedOutput.js';
import { flushMicrotasks } from '../../../../../../../../support/flushMicrotasks.js';
import sessionExpiredError from '../../../../../../../../support/sessionExpiredError.js';

const CONTEXT = { kind: 'organization', orgId: 5 };
const SOURCE = { id: 1, type: 'regular', currency: 'BRL' };
const SAVINGS = { id: 2, name: 'Savings', type: 'regular', currency: 'BRL' };
const WALLET = { id: 3, name: 'Wallet', type: 'regular', currency: 'BRL' };

function deferred() {
  const result = {};

  result.promise = new Promise((resolve, reject) => {
    Object.assign(result, { resolve, reject });
  });

  return result;
}

describe('useTransferDestinations', () => {
  let state;
  let setState;

  beforeEach(() => {
    state = { groups: null, loading: false, error: null };
    setState = jasmine.createSpy('setState').and.callFake((next) => {
      state = typeof next === 'function' ? next(state) : next;
    });
  });

  function build(client) {
    return buildTransferDestinationsLoad({
      context: CONTEXT, source: SOURCE, setState, requests: { current: 0 }, client,
    });
  }

  function fakeClient(listAccounts = jasmine.createSpy('listAccounts').and.resolveTo([])) {
    return { listAccounts };
  }

  async function settle() {
    await flushMicrotasks();
    await flushMicrotasks();
  }

  it('starts not loaded, without calling the server', () => {
    spyOn(BankClient, 'listAccounts');
    let result;

    function Probe() {
      result = useTransferDestinations(CONTEXT, SOURCE);
      return null;
    }

    renderedOutput(React.createElement(Probe));

    expect(result.state).toEqual({ groups: null, loading: false, error: null });
    expect(BankClient.listAccounts).not.toHaveBeenCalled();
    expect(() => result.dismiss()).not.toThrow();
  });

  it('calls nothing until load()', () => {
    const client = fakeClient();

    build(client);

    expect(client.listAccounts).not.toHaveBeenCalled();
  });

  it('lists the three account types, active only', async () => {
    const client = fakeClient();

    build(client)();
    await settle();

    expect(client.listAccounts.calls.allArgs()).toEqual([
      [CONTEXT, { type: 'regular', archived: false }],
      [CONTEXT, { type: 'debt', archived: false }],
      [CONTEXT, { type: 'investment', archived: false }],
    ]);
  });

  it('defaults to the bank client', async () => {
    spyOn(BankClient, 'listAccounts').and.resolveTo([]);

    build()();
    await settle();

    expect(BankClient.listAccounts).toHaveBeenCalledTimes(3);
  });

  it('stores the eligible destinations, grouped', async () => {
    const client = fakeClient(jasmine.createSpy('listAccounts').and.callFake(
      async (context, { type }) => (type === 'regular' ? [SOURCE, SAVINGS] : []),
    ));

    build(client)();
    await settle();

    expect(state).toEqual({
      groups: [{ type: 'regular', label: 'Accounts', accounts: [SAVINGS] }], loading: false, error: null,
    });
  });

  it('is loading, without the previous error, before the calls settle', () => {
    state = { groups: null, loading: false, error: { message: 'old' } };

    build(fakeClient(jasmine.createSpy('listAccounts').and.returnValue(deferred().promise)))();

    expect(state).toEqual({ groups: null, loading: true, error: null });
  });

  [
    ['a failure', new ApiError(500, 'Boom')],
    ['a not-found', new ApiError(404, 'Not found')],
  ].forEach(([label, error]) => {
    it(`reports ${label} with a retry`, async () => {
      const client = fakeClient(jasmine.createSpy('listAccounts').and.rejectWith(error));

      build(client)();
      await settle();

      expect(state.groups).toBeNull();
      expect(state.loading).toBeFalse();
      expect(state.error.kind).toBe('transient');

      client.listAccounts.calls.reset();
      client.listAccounts.and.resolveTo([]);
      state.error.retry();
      await settle();

      expect(client.listAccounts).toHaveBeenCalledTimes(3);
      expect(state.error).toBeNull();
    });
  });

  it('stays silent on an expired session', async () => {
    build(fakeClient(jasmine.createSpy('listAccounts').and.rejectWith(sessionExpiredError())))();
    await settle();

    expect(state.error).toBeNull();
  });

  describe('with an older request still running', () => {
    let first;
    let second;
    let load;

    beforeEach(() => {
      first = deferred();
      second = deferred();
      let calls = 0;
      load = build(fakeClient(jasmine.createSpy('listAccounts').and.callFake(() => {
        calls += 1;
        return calls <= 3 ? first.promise : second.promise;
      })));
      load();
      load();
    });

    it('ignores its late answer', async () => {
      second.resolve([WALLET]);
      await settle();
      const written = setState.calls.count();
      first.resolve([SAVINGS]);
      await settle();

      expect(setState.calls.count()).toBe(written);
      expect(state.groups[0].accounts).toEqual([WALLET, WALLET, WALLET]);
    });

    it('ignores its late failure', async () => {
      second.resolve([WALLET]);
      await settle();
      first.reject(new ApiError(500, 'Boom'));
      await settle();

      expect(state.error).toBeNull();
      expect(state.groups).not.toBeNull();
    });
  });

  describe('isEmpty', () => {
    it('reports a load without destinations', async () => {
      build(fakeClient())();
      await settle();

      expect(isEmpty(state)).toBeTrue();
    });

    it('is false before the load', () => {
      expect(isEmpty({ groups: null })).toBeFalse();
    });

    it('is false with destinations', () => {
      expect(isEmpty({ groups: [{ type: 'regular' }] })).toBeFalse();
    });
  });
});
