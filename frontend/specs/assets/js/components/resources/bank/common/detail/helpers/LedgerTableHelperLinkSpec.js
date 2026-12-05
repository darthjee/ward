import LedgerTableHelper from '../../../../../../../../../assets/js/components/resources/bank/common/detail/helpers/LedgerTableHelper.jsx';
import linkedRow from '../../../../../../../../support/linkedRow.js';
import { renderedOutput } from '../../../../../../../../support/renderedOutput.js';

const COFFEE = {
  id: 2, date: '2026-05-02', amount: '-12.50', description: 'Coffee', notes: null, balance: '87.50', payment_generated: false, transfer: null,
};
const OPENING = { date: '2026-01-01', amount: '100.00', balance: '100.00' };
const noop = () => undefined;
const HANDLERS = {
  onEdit: noop, onDeleteTransaction: noop, onLinkTransfer: noop, onUnlinkTransfer: noop,
};

describe('LedgerTableHelper link / unlink actions', () => {
  function output(rows, overrides = {}) {
    return renderedOutput(LedgerTableHelper.render({
      ledger: { transactions: rows, opening: OPENING },
      context: { kind: 'personal' },
      currency: 'BRL',
      editingId: null,
      readOnly: false,
      canWrite: true,
      busy: false,
      canDelete: true,
      canEditPaymentTransactions: true,
      page: 1,
      firstPageHref: '#/bank/accounts/12?page=1',
      ...overrides,
    }, HANDLERS));
  }

  it('offers Link as transfer on an unlinked row after Edit and Delete', () => {
    expect(output([COFFEE]).containsInOrder('Coffee', 'Edit', 'Delete', 'Link as transfer')).toBeTrue();
  });

  it('offers Unlink transfer, not Link, on a linked row', () => {
    const page = output([linkedRow()]);

    expect(page.contains('Unlink transfer')).toBeTrue();
    expect(page.contains('Link as transfer')).toBeFalse();
  });

  it('offers neither on a bill payment pair', () => {
    const page = output([linkedRow({}, { payment_generated: true })]);

    expect(page.contains('Unlink transfer')).toBeFalse();
    expect(page.contains('Link as transfer')).toBeFalse();
  });

  it('offers neither to a role that may not write', () => {
    const page = output([COFFEE, linkedRow()], { canWrite: false });

    expect(page.contains('Unlink transfer')).toBeFalse();
    expect(page.contains('Link as transfer')).toBeFalse();
  });

  describe('on an archived account', () => {
    it('keeps Unlink transfer, with the actions column', () => {
      const page = output([COFFEE, linkedRow()], { readOnly: true });

      expect(page.contains('Unlink transfer')).toBeTrue();
      expect(page.contains('Link as transfer')).toBeFalse();
      expect(page.contains('Edit')).toBeFalse();
      expect(page.containsAttribute('aria-label', 'Actions')).toBeTrue();
    });

    it('has no actions column without a row to unlink', () => {
      expect(output([COFFEE], { readOnly: true }).containsAttribute('aria-label', 'Actions')).toBeFalse();
    });

    it('has no actions column for a reader', () => {
      expect(output([linkedRow()], { readOnly: true, canWrite: false }).containsAttribute('aria-label', 'Actions'))
        .toBeFalse();
    });
  });
});
