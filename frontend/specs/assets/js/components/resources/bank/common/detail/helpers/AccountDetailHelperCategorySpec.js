import React from 'react';
import AccountDetailHelper from '../../../../../../../../../assets/js/components/resources/bank/common/detail/helpers/AccountDetailHelper.jsx';
import LedgerTableHelper from '../../../../../../../../../assets/js/components/resources/bank/common/detail/helpers/LedgerTableHelper.jsx';
import { initialLedgerForm } from '../../../../../../../../../assets/js/components/resources/bank/common/detail/hooks/useLedgerForm.js';
import { renderedOutput } from '../../../../../../../../support/renderedOutput.js';

const ACCOUNT = {
  id: 3, name: 'Thing', currency: 'BRL', balance: '1.00', archived_at: null,
};
const LEDGER = {
  transactions: [],
  opening: { date: '2026-01-01', amount: '1.00', balance: '1.00' },
  pagination: {
    page: 1, per_page: 50, total_pages: 1, total_count: 0,
  },
};
const noop = () => undefined;
const HANDLERS = new Proxy({}, { get: () => noop });

function state(overrides = {}) {
  return {
    context: { kind: 'personal' },
    accountId: '3',
    page: 1,
    data: { account: ACCOUNT, ledger: LEDGER },
    loadError: null,
    error: null,
    form: initialLedgerForm('2026-05-10'),
    actionPending: null,
    confirmation: null,
    canManageAccounts: true,
    canDelete: true,
    canWrite: true,
    canEditPaymentTransactions: true,
    ...overrides,
  };
}

describe('AccountDetailHelper categories', () => {
  const options = {
    base: '/bank/things',
    backLabel: 'Things',
    renderHeader: () => React.createElement('h1', null, 'HEADER'),
  };

  it('passes the categories to the form and the ledger table', () => {
    const table = spyOn(LedgerTableHelper, 'render').and.callThrough();
    const categories = [{
      id: 1, name: 'Groceries', kind: 'expense', archived_at: null,
    }];
    const form = { ...initialLedgerForm('2026-05-10'), categoryOpen: true };

    const page = renderedOutput(AccountDetailHelper.render(state({ categories, form }), HANDLERS, options));

    expect(page.contains('Groceries')).toBeTrue();
    expect(table.calls.mostRecent().args[0].categories).toBe(categories);
  });
});
