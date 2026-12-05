import React from 'react';
import AccountDetailHelper from '../../../../../../../../../assets/js/components/resources/bank/common/detail/helpers/AccountDetailHelper.jsx';
import LedgerTableHelper from '../../../../../../../../../assets/js/components/resources/bank/common/detail/helpers/LedgerTableHelper.jsx';
import DetailConfirmHelper from '../../../../../../../../../assets/js/components/resources/bank/common/detail/helpers/DetailConfirmHelper.jsx';
import LinkTransferModal from '../../../../../../../../../assets/js/components/resources/bank/common/transfers/LinkTransferModal.jsx';
import { initialLedgerForm } from '../../../../../../../../../assets/js/components/resources/bank/common/detail/hooks/useLedgerForm.js';

const ACCOUNT = {
  id: 3, name: 'Thing', currency: 'BRL', balance: '1.00', archived_at: null,
};
const LEDGER = {
  transactions: [],
  opening: null,
  pagination: {
    page: 1, per_page: 50, total_pages: 1, total_count: 0,
  },
};
const HANDLERS = {
  onCloseLink: () => undefined, onLinked: () => undefined, onConfirm: () => undefined, onCancelConfirm: () => undefined,
};
const ROW = { id: 9, description: 'Coffee', amount: '-1.00' };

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
    linkRow: null,
    canManageAccounts: true,
    canDelete: true,
    canWrite: true,
    canEditPaymentTransactions: true,
    ...overrides,
  };
}

function findAll(node, predicate, acc = []) {
  if (Array.isArray(node)) {
    node.forEach((child) => findAll(child, predicate, acc));
    return acc;
  }

  if (!node || typeof node !== 'object') {
    return acc;
  }

  if (predicate(node)) {
    acc.push(node);
  }

  return findAll(node.props?.children, predicate, acc);
}

describe('AccountDetailHelper transfer actions', () => {
  const options = { base: '/bank/things', backLabel: 'Things', renderHeader: () => React.createElement('h1') };

  function render(overrides) {
    return AccountDetailHelper.render(state(overrides), HANDLERS, options);
  }

  it('renders the link picker of the row being linked', () => {
    const [modal] = findAll(render({ linkRow: ROW }), (node) => node.type === LinkTransferModal);

    expect(modal.props).toEqual({
      context: { kind: 'personal' },
      account: ACCOUNT,
      row: ROW,
      onClose: HANDLERS.onCloseLink,
      onLinked: HANDLERS.onLinked,
    });
  });

  it('passes the write permission to the ledger', () => {
    spyOn(LedgerTableHelper, 'render').and.returnValue(null);

    render({ canWrite: false });

    expect(LedgerTableHelper.render.calls.mostRecent().args[0].canWrite).toBeFalse();
  });

  it('renders the confirmation through DetailConfirmHelper', () => {
    const confirmation = { kind: 'unlinkTransfer' };

    spyOn(DetailConfirmHelper, 'render').and.returnValue(null);

    render({ confirmation });

    expect(DetailConfirmHelper.render).toHaveBeenCalledWith(confirmation, jasmine.objectContaining({ confirmation }), HANDLERS);
  });
});
