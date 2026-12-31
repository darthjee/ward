import React from 'react';
import AccountDetailHelper from '../../../../../../../../../assets/js/components/resources/bank/common/detail/helpers/AccountDetailHelper.jsx';
import BankAccountDetailHelper from '../../../../../../../../../assets/js/components/resources/bank/accounts/pages/helpers/BankAccountDetailHelper.jsx';
import BankDebtDetailHelper from '../../../../../../../../../assets/js/components/resources/bank/debts/pages/helpers/BankDebtDetailHelper.jsx';
import BankInvestmentDetailHelper from '../../../../../../../../../assets/js/components/resources/bank/investments/pages/helpers/BankInvestmentDetailHelper.jsx';
import BankProviderDetailHelper from '../../../../../../../../../assets/js/components/resources/bank/providers/pages/helpers/BankProviderDetailHelper.jsx';
import { initialLedgerForm } from '../../../../../../../../../assets/js/components/resources/bank/common/detail/hooks/useLedgerForm.js';
import { renderedOutput } from '../../../../../../../../support/renderedOutput.js';

const ACCOUNT = {
  id: 3, name: 'Thing', currency: 'BRL', balance: '1.00', archived_at: null,
};
const OPENING = { date: '2026-01-01', amount: '1.00', balance: '1.00' };
const FILTERS = { q: 'rent', dateFrom: '2026-01-01', dateTo: '' };
const INVALID = { kind: 'validation', messages: ['Bad range'] };
const noop = () => undefined;
const HANDLERS = new Proxy({}, { get: () => noop });

function ledger(totalPages = 1) {
  return {
    transactions: [],
    opening: OPENING,
    pagination: {
      page: 1, per_page: 50, total_pages: totalPages, total_count: 0,
    },
  };
}

function state(overrides = {}) {
  return {
    context: { kind: 'personal' },
    accountId: '3',
    page: 1,
    filters: FILTERS,
    data: { account: ACCOUNT, ledger: ledger() },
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

describe('AccountDetailHelper ledger filters', () => {
  let options;

  beforeEach(() => {
    options = {
      base: '/bank/things',
      backLabel: 'Things',
      renderHeader: jasmine.createSpy('renderHeader').and.returnValue(React.createElement('h1', null, 'HEADER')),
    };
  });

  function render(overrides) {
    return renderedOutput(AccountDetailHelper.render(state(overrides), HANDLERS, options));
  }

  it('renders the bar above the Ledger heading', () => {
    expect(render().containsInOrder('HEADER', 'ledger-filter-q', '>Ledger</h2>')).toBeTrue();
  });

  [
    ['accounts', BankAccountDetailHelper],
    ['debts', BankDebtDetailHelper],
    ['investments', BankInvestmentDetailHelper],
    ['providers', BankProviderDetailHelper],
  ].forEach(([section, helper]) => {
    it(`renders the bar on the ${section} detail page`, () => {
      spyOn(AccountDetailHelper, 'render').and.callThrough();
      const pageState = state({ data: null, loadError: INVALID });
      const page = renderedOutput(helper.render(pageState, HANDLERS));

      expect(AccountDetailHelper.render).toHaveBeenCalled();
      expect(page.contains('ledger-filter-q')).toBeTrue();
    });
  });

  it('keeps the bar, with the values, when the first load is invalid', () => {
    const page = render({ data: null, loadError: INVALID });

    expect(page.containsInOrder('Bad range', 'value="rent"', 'value="2026-01-01"')).toBeTrue();
  });

  it('hides the bar on another first load failure and while loading', () => {
    const failed = render({ data: null, loadError: { kind: 'transient', messages: ['Down'] } });

    expect(failed.contains('ledger-filter-q')).toBeFalse();
    expect(render({ data: null }).contains('ledger-filter-q')).toBeFalse();
  });

  it('treats a filtered account as having transactions', () => {
    render();

    expect(options.renderHeader.calls.mostRecent().args[0].hasTransactions).toBeTrue();
  });

  it('trusts the count without filters', () => {
    render({ filters: { q: '', dateFrom: '', dateTo: '' } });

    expect(options.renderHeader.calls.mostRecent().args[0].hasTransactions).toBeFalse();
  });

  it('keeps the filters in the pagination links', () => {
    const page = render({ data: { account: ACCOUNT, ledger: ledger(3) } });

    expect(page.contains('#/bank/things/3?page=2&amp;q=rent&amp;date_from=2026-01-01')).toBeTrue();
  });

  it('shows the opening row alone on an empty filtered result', () => {
    const page = render();

    expect(page.contains('Opening balance')).toBeTrue();
    expect(page.contains('No transactions on this page')).toBeFalse();
  });

  it('keeps the filters in the way back from a page past the last', () => {
    const past = { ...ledger(), opening: null };
    const page = render({ page: 9, data: { account: ACCOUNT, ledger: past } });

    expect(page.contains('#/bank/things/3?page=1&amp;q=rent&amp;date_from=2026-01-01')).toBeTrue();
  });
});
