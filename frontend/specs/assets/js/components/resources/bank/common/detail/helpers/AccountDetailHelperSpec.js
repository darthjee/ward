import React from 'react';
import AccountDetailHelper from '../../../../../../../../../assets/js/components/resources/bank/common/detail/helpers/AccountDetailHelper.jsx';
import LedgerTableHelper from '../../../../../../../../../assets/js/components/resources/bank/common/detail/helpers/LedgerTableHelper.jsx';
import { initialLedgerForm } from '../../../../../../../../../assets/js/components/resources/bank/common/detail/hooks/useLedgerForm.js';
import linkedRow from '../../../../../../../../support/linkedRow.js';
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

describe('AccountDetailHelper', () => {
  let options;

  beforeEach(() => {
    options = {
      base: '/bank/things',
      backLabel: 'Things',
      renderHeader: jasmine.createSpy('renderHeader').and.returnValue(React.createElement('h1', null, 'HEADER')),
    };
  });

  it('links back to the section list with its label', () => {
    expect(renderedOutput(AccountDetailHelper.render(state(), HANDLERS, options))
      .containsInOrder('href="#/bank/things"', '← Things')).toBeTrue();
  });

  it('renders the section header with the has-transactions signal', () => {
    renderedOutput(AccountDetailHelper.render(state(), HANDLERS, options));

    expect(options.renderHeader).toHaveBeenCalledWith({
      account: ACCOUNT,
      hasTransactions: false,
      actionPending: null,
      context: { kind: 'personal' },
      canManageAccounts: true,
      canDelete: true,
      reconcile: undefined,
    }, HANDLERS);
  });

  it('passes the permissions to the header and hides the ledger Delete without delete', () => {
    const page = renderedOutput(AccountDetailHelper.render(
      state({
        canManageAccounts: false,
        canDelete: false,
        data: {
          account: ACCOUNT,
          ledger: {
            ...LEDGER,
            transactions: [{
              id: 9, date: '2026-02-01', description: 'Coffee', amount: '-1.00', balance: '0.00',
            }],
          },
        },
      }),
      HANDLERS,
      options,
    ));

    expect(options.renderHeader.calls.mostRecent().args[0]).toEqual(jasmine.objectContaining({
      canManageAccounts: false, canDelete: false,
    }));
    expect(page.contains('>Delete<')).toBeFalse();
    expect(page.contains('>Edit<')).toBeTrue();
  });

  it('passes the payment-transaction edit permission to the ledger table', () => {
    spyOn(LedgerTableHelper, 'render').and.callThrough();

    renderedOutput(AccountDetailHelper.render(state({ canEditPaymentTransactions: false }), HANDLERS, options));

    expect(LedgerTableHelper.render).toHaveBeenCalledWith(
      jasmine.objectContaining({ canEditPaymentTransactions: false, canDelete: true }),
      HANDLERS,
    );
  });

  it('passes the owner context to the ledger table', () => {
    spyOn(LedgerTableHelper, 'render').and.callThrough();

    renderedOutput(AccountDetailHelper.render(state({ context: { kind: 'organization', orgId: 5 } }), HANDLERS, options));

    expect(LedgerTableHelper.render).toHaveBeenCalledWith(
      jasmine.objectContaining({ context: { kind: 'organization', orgId: 5 } }),
      HANDLERS,
    );
  });

  it('renders the shortcuts slot between the Ledger heading and the inline form', () => {
    const renderShortcuts = jasmine.createSpy('renderShortcuts').and.returnValue(React.createElement('p', null, 'SHORTCUTS'));
    const pageState = state({ extra: 'X' });
    const page = renderedOutput(AccountDetailHelper.render(pageState, HANDLERS, { ...options, renderShortcuts }));

    expect(page.containsInOrder('HEADER', 'Ledger', 'SHORTCUTS', '>Transfer</button>', 'New transaction')).toBeTrue();
    expect(renderShortcuts).toHaveBeenCalledWith(ACCOUNT, HANDLERS, pageState);
  });

  it('renders the after-header slot between the header and the Ledger heading', () => {
    const renderAfterHeader = jasmine.createSpy('renderAfterHeader').and.returnValue(React.createElement('p', null, 'AFTER'));
    const pageState = state();
    const page = renderedOutput(AccountDetailHelper.render(pageState, HANDLERS, { ...options, renderAfterHeader }));

    expect(page.containsInOrder('HEADER', 'AFTER', 'Ledger')).toBeTrue();
    expect(renderAfterHeader).toHaveBeenCalledWith(ACCOUNT, HANDLERS, pageState);
  });

  it('renders no after-header block without the slot', () => {
    expect(renderedOutput(AccountDetailHelper.render(state(), HANDLERS, options)).contains('AFTER')).toBeFalse();
  });

  it('renders without shortcuts', () => {
    expect(renderedOutput(AccountDetailHelper.render(state(), HANDLERS, options)).containsInOrder('Ledger', 'New transaction'))
      .toBeTrue();
  });

  describe('Transfer row', () => {
    function page(type, overrides = {}, account = {}) {
      const data = { account: { ...ACCOUNT, type, ...account }, ledger: LEDGER };

      return renderedOutput(AccountDetailHelper.render(state({ data, ...overrides }), HANDLERS, options));
    }

    ['regular', 'debt', 'investment'].forEach((type) => {
      it(`renders alone under the Ledger heading of a ${type} account, before the inline form`, () => {
        const output = page(type);

        expect(output.containsInOrder('Ledger', '>Transfer</button>', 'New transaction')).toBeTrue();
        expect(output.containsAttribute('aria-label', 'Transfer')).toBeFalse();
      });
    });

    [
      ['on an archived account', 'regular', {}, { archived_at: '2026-01-01T00:00:00Z' }],
      ['on a provider expense', 'provider_expense', {}, {}],
      ['without write permission', 'regular', { canWrite: false }, {}],
    ].forEach(([label, type, overrides, account]) => {
      it(`is hidden ${label}`, () => {
        expect(page(type, overrides, account).contains('>Transfer</button>')).toBeFalse();
      });
    });
  });

  describe('per-row slot', () => {
    const ROW = {
      id: 7, date: '2026-05-02', amount: '-1.00', description: 'Charge', notes: null, balance: '0.00',
    };
    const WITH_ROW = { account: ACCOUNT, ledger: { ...LEDGER, transactions: [ROW] } };

    it('passes the transaction, the handlers and the page state', () => {
      const renderRowExtra = jasmine.createSpy('renderRowExtra').and.returnValue('ROW EXTRA');
      const pageState = state({ data: WITH_ROW });
      const page = renderedOutput(AccountDetailHelper.render(pageState, HANDLERS, { ...options, renderRowExtra }));

      expect(page.containsInOrder('Charge', 'ROW EXTRA')).toBeTrue();
      expect(renderRowExtra).toHaveBeenCalledWith(ROW, HANDLERS, pageState);
    });

    it('still renders on an archived account', () => {
      const archived = { ...WITH_ROW, account: { ...ACCOUNT, archived_at: '2026-01-01T00:00:00Z' } };
      const page = renderedOutput(AccountDetailHelper.render(state({ data: archived }), HANDLERS, {
        ...options, renderRowExtra: () => 'ROW EXTRA',
      }));

      expect(page.contains('ROW EXTRA')).toBeTrue();
    });
  });

  describe('confirmation kinds', () => {
    function confirmModal(confirmation, overrides = {}) {
      const element = AccountDetailHelper.render(state({ confirmation, ...overrides }), HANDLERS, options);
      const found = [];
      const walk = (node) => {
        if (Array.isArray(node)) {
          node.forEach(walk);
          return;
        }

        if (!node || typeof node !== 'object') {
          return;
        }

        if (node.props?.onConfirm && node.props?.title) {
          found.push(node);
        }

        walk(node.props?.children);
      };

      walk(element);
      return found[0].props;
    }

    it('confirms an account delete', () => {
      const props = confirmModal({ kind: 'account' });

      expect(props.title).toEqual('Delete account');
      expect(props.confirmLabel).toEqual('Delete');
      expect(props.children).toContain('Delete this account?');
    });

    it('confirms a transaction delete', () => {
      const props = confirmModal({ kind: 'transaction', transaction: { id: 1, description: 'Coffee' } });

      expect(props.title).toEqual('Delete transaction');
      expect(props.children).toContain('Coffee');
      expect(props.children).not.toContain('already sent to the accountant');
    });

    it('adds the warning to the delete of a sent charge', () => {
      const props = confirmModal({
        kind: 'transaction', transaction: { id: 1, description: 'Rent', sent_to_accountant_at: '2026-05-01T00:00:00Z' },
      });

      expect(props.children).toContain('Rent');
      expect(props.children).toContain('This charge was already sent to the accountant');
    });

    it('confirms deleting both sides of a transfer, naming the two accounts', () => {
      const props = confirmModal({ kind: 'transaction', transaction: linkedRow(), accountName: 'Checking' });

      expect(props.title).toEqual('Delete transaction');
      expect(props.children).toEqual(
        'Delete the transfer “Rainy day”? This deletes both sides of the transfer (Checking and Savings). This cannot be undone.',
      );
    });

    it('adds the warning to the delete of a sent transfer', () => {
      const transaction = linkedRow({}, { sent_to_accountant_at: '2026-05-01T00:00:00Z' });
      const props = confirmModal({ kind: 'transaction', transaction, accountName: 'Checking' });

      expect(props.children).toContain('(Checking and Savings)');
      expect(props.children).toContain('This charge was already sent to the accountant');
    });

    it('keeps the text of an unlinked row', () => {
      const props = confirmModal({ kind: 'transaction', transaction: { id: 1, description: 'Coffee', transfer: null } });

      expect(props.children).toEqual('Delete the transaction “Coffee”? This cannot be undone.');
    });

    it('confirms saving a sent charge, pending while the form saves', () => {
      const form = { ...initialLedgerForm('2026-05-10'), pending: true };
      const props = confirmModal({ kind: 'sentEdit' }, { form });

      expect(props.confirmLabel).toEqual('Save');
      expect(props.children).toContain('This charge was already sent to the accountant');
      expect(props.pending).toBeTrue();
    });

    it('is pending while a delete runs', () => {
      expect(confirmModal({ kind: 'account' }, { actionPending: 'delete' }).pending).toBeTrue();
      expect(confirmModal({ kind: 'account' }).pending).toBeFalse();
    });

    it('is closed without a confirmation', () => {
      const props = confirmModal(null);

      expect(props.show).toBeFalse();
      expect(props.children).toBeNull();
    });
  });

  it('links the empty page back to page 1 under the section base', () => {
    const page = renderedOutput(AccountDetailHelper.render(state({
      page: 3, data: { account: ACCOUNT, ledger: { ...LEDGER, opening: null } },
    }), HANDLERS, options));

    expect(page.containsAttribute('href', '#/bank/things/3?page=1')).toBeTrue();
  });
});
