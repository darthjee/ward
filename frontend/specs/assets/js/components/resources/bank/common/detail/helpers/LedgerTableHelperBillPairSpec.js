import LedgerTableHelper from '../../../../../../../../../assets/js/components/resources/bank/common/detail/helpers/LedgerTableHelper.jsx';
import linkedRow from '../../../../../../../../support/linkedRow.js';
import { renderedOutput } from '../../../../../../../../support/renderedOutput.js';

describe('LedgerTableHelper bill-payment pairs', () => {
  const handlers = {
    onEdit: () => null, onDeleteTransaction: () => null, onLinkTransfer: () => null, onUnlinkTransfer: () => null,
  };

  function output(overrides) {
    return renderedOutput(LedgerTableHelper.render({
      ledger: { transactions: [], opening: null },
      currency: 'BRL',
      editingId: null,
      readOnly: false,
      busy: false,
      canDelete: true,
      canEditPaymentTransactions: true,
      page: 1,
      firstPageHref: '#/bank/accounts/12?page=1',
      context: { kind: 'personal' },
      ...overrides,
    }, handlers));
  }

  const HINT = 'Undo the payment from the bill';
  const PAIR = linkedRow({}, { id: 21, description: 'Bill pair', payment_generated: true });
  const LOCKED_PAIR = linkedRow({ cleared: true }, { id: 22, description: 'Locked pair', payment_generated: true });
  const CHARGE = {
    id: 23, date: '2026-05-01', amount: '-50.00', description: 'Charge', notes: null, balance: '0.00', payment_generated: true, transfer: null,
  };
  const MANUAL = linkedRow({}, { id: 24, description: 'Manual', payment_generated: false });
  const LOCKED_MANUAL = linkedRow({ cleared: true }, { id: 25, description: 'Locked manual', payment_generated: false });

  function pageOf(row, overrides) {
    return output({ ledger: { transactions: [row], opening: null }, canWrite: true, ...overrides });
  }

  [['a bill pair', PAIR], ['a bill pair with a cleared counterpart', LOCKED_PAIR]].forEach(([label, row]) => {
    it(`shows the hint instead of Delete on ${label}`, () => {
      const page = pageOf(row);

      expect(page.contains(HINT)).toBeTrue();
      expect(page.contains('Delete')).toBeFalse();
    });

    it(`shows neither the hint nor Delete on ${label} without the delete permission`, () => {
      const page = pageOf(row, { canDelete: false });

      expect(page.contains(HINT)).toBeFalse();
      expect(page.contains('Delete')).toBeFalse();
    });

    it(`shows no hint on ${label} on an archived account`, () => {
      expect(pageOf(row, { readOnly: true }).contains(HINT)).toBeFalse();
    });

    it(`offers no Unlink on ${label}`, () => {
      expect(pageOf(row).contains('Unlink transfer')).toBeFalse();
    });
  });

  it('keeps Edit on a bill pair with the payment permission', () => {
    expect(pageOf(PAIR).contains('Edit')).toBeTrue();
  });

  it('hides Edit on a bill pair without the payment permission', () => {
    expect(pageOf(PAIR, { canEditPaymentTransactions: false }).contains('Edit')).toBeFalse();
  });

  it('keeps Delete on the charge row, without the hint', () => {
    const page = pageOf(CHARGE);

    expect(page.contains('Delete')).toBeTrue();
    expect(page.contains(HINT)).toBeFalse();
  });

  it('keeps Delete and Unlink on an unlocked manual transfer, without the hint', () => {
    const page = pageOf(MANUAL);

    expect(page.contains('Delete')).toBeTrue();
    expect(page.contains('Unlink transfer')).toBeTrue();
    expect(page.contains(HINT)).toBeFalse();
  });

  it('still hides Delete, with no hint, on a locked manual transfer', () => {
    const page = pageOf(LOCKED_MANUAL);

    expect(page.contains('Delete')).toBeFalse();
    expect(page.contains(HINT)).toBeFalse();
  });
});
