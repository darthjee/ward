import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import useAccountDetail from '../../../../../../../../../assets/js/components/resources/bank/common/detail/hooks/useAccountDetail.js';
import {
  DEFAULT_OWNER_CONTEXT,
  OwnerContext,
} from '../../../../../../../../../assets/js/components/common/ownerContext/hooks/useOwnerContext.js';
import LedgerFormController from '../../../../../../../../../assets/js/components/resources/bank/common/detail/controllers/LedgerFormController.js';
import { installFakeWindow, uninstallFakeWindow } from '../../../../../../../../support/fakeWindow.js';

function probe(base, context = DEFAULT_OWNER_CONTEXT.context, role = 'owner') {
  let result;
  const Probe = () => {
    result = useAccountDetail(base);
    return null;
  };

  renderToStaticMarkup(React.createElement(
    OwnerContext.Provider,
    { value: { ...DEFAULT_OWNER_CONTEXT, context, userId: 1, role } },
    React.createElement(Probe),
  ));

  return result;
}

describe('useAccountDetail', () => {
  afterEach(() => {
    uninstallFakeWindow();
  });

  it('reads the account id under the given section base', () => {
    installFakeWindow({ location: { hash: '#/orgs/5/bank/debts/7?page=4' } });

    const result = probe('/bank/debts', { kind: 'organization', orgId: 5 });

    expect(result.notFound).toBeFalse();
    expect(result.state).toEqual(jasmine.objectContaining({ accountId: '7', page: 4, data: null }));
    expect(result.handlers.onStartNew).toEqual(jasmine.any(Function));
    expect(result.reload).toEqual(jasmine.any(Function));
    expect(result.ledgerForm.form.editing).toBeNull();
    expect(result.ledgerForm.actions.reset).toEqual(jasmine.any(Function));
  });

  it('grants every account permission to an admin', () => {
    installFakeWindow({ location: { hash: '#/orgs/5/bank/debts/7' } });

    const { state } = probe('/bank/debts', { kind: 'organization', orgId: 5 }, 'admin');

    expect(state.canManageAccounts).toBeTrue();
    expect(state.canDelete).toBeTrue();
    expect(state.canEditPaymentTransactions).toBeTrue();
  });

  it('lets an owner edit payment-generated transactions', () => {
    installFakeWindow({ location: { hash: '#/orgs/5/bank/debts/7' } });

    const { state } = probe('/bank/debts', { kind: 'organization', orgId: 5 }, 'owner');

    expect(state.canEditPaymentTransactions).toBeTrue();
  });

  it('denies managing, deleting and editing payment transactions to a user', () => {
    installFakeWindow({ location: { hash: '#/orgs/5/bank/debts/7' } });

    const { state } = probe('/bank/debts', { kind: 'organization', orgId: 5 }, 'user');

    expect(state.canManageAccounts).toBeFalse();
    expect(state.canDelete).toBeFalse();
    expect(state.canEditPaymentTransactions).toBeFalse();
  });

  it('starts with the categories unavailable', () => {
    installFakeWindow({ location: { hash: '#/bank/accounts/7' } });

    expect(probe('/bank/accounts').state.categories).toBeNull();
  });

  it('starts with the link picker closed, with its handlers', () => {
    installFakeWindow({ location: { hash: '#/bank/accounts/7' } });

    const { state, handlers } = probe('/bank/accounts');

    expect(state.linkRow).toBeNull();
    expect(handlers.onLinkTransfer).toEqual(jasmine.any(Function));
    expect(handlers.onUnlinkTransfer).toEqual(jasmine.any(Function));
  });

  describe('canWrite', () => {
    [
      ['owner', true], ['admin', true], ['user', true], [null, false], ['stranger', false],
    ].forEach(([role, expected]) => {
      it(`is ${expected} for the role ${role}`, () => {
        installFakeWindow({ location: { hash: '#/orgs/5/bank/accounts/7' } });

        const { state } = probe('/bank/accounts', { kind: 'organization', orgId: 5 }, role);

        expect(state.canWrite).toBe(expected);
      });
    });
  });

  describe('reconcile', () => {
    it('exposes the reconcile state, off, and its handlers', () => {
      installFakeWindow({ location: { hash: '#/bank/accounts/7' } });

      const { state, handlers } = probe('/bank/accounts');

      expect(state.reconcile).toEqual(jasmine.objectContaining({ mode: 'off', statement: null }));
      expect(handlers.reconcile.onReconcile).toEqual(jasmine.any(Function));
      expect(handlers.reconcile.onFinish).toEqual(jasmine.any(Function));
    });

    it('grants write but not cancel to a user', () => {
      installFakeWindow({ location: { hash: '#/orgs/5/bank/accounts/7' } });

      const { state } = probe('/bank/accounts', { kind: 'organization', orgId: 5 }, 'user');

      expect(state.reconcile.canWrite).toBeTrue();
      expect(state.reconcile.canCancel).toBeFalse();
    });

    it('grants write and cancel to an admin', () => {
      installFakeWindow({ location: { hash: '#/orgs/5/bank/accounts/7' } });

      const { state } = probe('/bank/accounts', { kind: 'organization', orgId: 5 }, 'admin');

      expect(state.reconcile.canWrite).toBeTrue();
      expect(state.reconcile.canCancel).toBeTrue();
    });
  });

  describe('filters', () => {
    const QUERY = 'q=rent&date_from=2026-01-01&date_to=2026-01-31';
    const FILTERS = { q: 'rent', dateFrom: '2026-01-01', dateTo: '2026-01-31' };

    [
      ['Personal', { kind: 'personal' }, '#/bank/accounts/7'],
      ['an organization', { kind: 'organization', orgId: 5 }, '#/orgs/5/bank/accounts/7'],
    ].forEach(([label, context, path]) => {
      describe(`in ${label}`, () => {
        let fakeWindow;

        beforeEach(() => {
          fakeWindow = installFakeWindow({ location: { hash: `${path}?page=4&${QUERY}` } });
        });

        function submit() {
          probe('/bank/accounts', context).handlers.onSubmit({ preventDefault: () => undefined });
        }

        it('reads them from the hash', () => {
          expect(probe('/bank/accounts', context).state.filters).toEqual(FILTERS);
        });

        it('goes to page 1 on a filter change', () => {
          probe('/bank/accounts', context).handlers.onFiltersChange({ ...FILTERS, q: 'gas' });

          expect(fakeWindow.location.hash)
            .toBe(`${path}?page=1&q=gas&date_from=2026-01-01&date_to=2026-01-31`);
        });

        it('drops cleared filters from the hash', () => {
          probe('/bank/accounts', context).handlers.onFiltersChange({ q: '', dateFrom: '', dateTo: '' });

          expect(fakeWindow.location.hash).toBe(`${path}?page=1`);
        });

        it('keeps them when a create goes to page 1', () => {
          spyOn(LedgerFormController.prototype, 'submit').and.callFake(function submitted() {
            this.afterSave(null, 4);
          });

          submit();

          expect(fakeWindow.location.hash).toBe(`${path}?page=1&${QUERY}`);
        });

        it('keeps the hash after an edit', () => {
          spyOn(LedgerFormController.prototype, 'submit').and.callFake(function submitted() {
            this.afterSave({ id: 1 }, 4);
          });

          submit();

          expect(fakeWindow.location.hash).toBe(`${path}?page=4&${QUERY}`);
        });
      });
    });
  });
});
