import {
  LINK_DISABLED_LABELS, canLinkRow, canUnlinkRow, filterLinkAccounts, isOppositeAmount, linkDisabledLabel,
  linkDisabledReason,
} from '../../../../../../../../../assets/js/components/resources/bank/common/transfers/controllers/linkCandidates.js';
import linkedRow from '../../../../../../../../support/linkedRow.js';

const CURRENT = { id: 1, name: 'Checking', type: 'regular', currency: 'BRL' };
const SOURCE_ROW = { id: 7, amount: '-100.00', payment_generated: false, transfer: null };

function account(attrs) {
  return {
    id: 2, name: 'Savings', type: 'regular', currency: 'BRL', archived_at: null, ...attrs,
  };
}

function row(attrs) {
  return {
    id: 8, amount: '100.00', payment_generated: false, transfer: null, ...attrs,
  };
}

describe('linkCandidates', () => {
  describe('filterLinkAccounts', () => {
    it('keeps an active account of the same currency', () => {
      expect(filterLinkAccounts([account()], CURRENT)).toEqual([account()]);
    });

    [
      ['another currency', { currency: 'USD' }],
      ['an archived account', { archived_at: '2026-01-01' }],
      ['the current account', { id: 1 }],
      ['a provider expense', { type: 'provider_expense' }],
    ].forEach(([label, attrs]) => {
      it(`drops ${label}`, () => {
        expect(filterLinkAccounts([account(attrs)], CURRENT)).toEqual([]);
      });
    });
  });

  describe('isOppositeAmount', () => {
    [
      ['-100.00', '100.00'],
      ['100.00', '-100.00'],
      ['-100.5', '100.50'],
      ['-0100.50', '+100.5'],
      ['-7', '7.000'],
      ['0.00', '-0'],
    ].forEach(([first, second]) => {
      it(`matches ${first} and ${second}`, () => {
        expect(isOppositeAmount(first, second)).toBe(true);
      });
    });

    [
      ['-100.00', '-100.00'],
      ['100.00', '100.00'],
      ['-100.00', '100.01'],
      ['-0.1', '0.10000000000000001'],
      ['-1', 'abc'],
    ].forEach(([first, second]) => {
      it(`does not match ${first} and ${second}`, () => {
        expect(isOppositeAmount(first, second)).toBe(false);
      });
    });
  });

  describe('linkDisabledReason', () => {
    it('is null for an eligible row', () => {
      expect(linkDisabledReason(row(), SOURCE_ROW)).toBeNull();
    });

    it('flags a bill payment first, even when linked', () => {
      expect(linkDisabledReason(linkedRow({}, { payment_generated: true, amount: '1.00' }), SOURCE_ROW))
        .toBe('billPayment');
    });

    it('flags an already linked row before the amount', () => {
      expect(linkDisabledReason(linkedRow({}, { amount: '1.00' }), SOURCE_ROW)).toBe('linked');
    });

    it('flags an amount that is not the opposite', () => {
      expect(linkDisabledReason(row({ amount: '-100.00' }), SOURCE_ROW)).toBe('amount');
    });

    it('treats a missing transfer as unlinked', () => {
      expect(linkDisabledReason({ id: 8, amount: '100.00' }, SOURCE_ROW)).toBeNull();
    });
  });

  describe('linkDisabledLabel', () => {
    it('has a label per reason', () => {
      expect([...LINK_DISABLED_LABELS]).toEqual([
        ['billPayment', 'bill payment'],
        ['linked', 'already linked'],
        ['amount', "amount doesn't match"],
      ]);
    });

    it('reads a reason label', () => {
      expect(linkDisabledLabel('amount')).toBe("amount doesn't match");
    });

    it('is null when eligible', () => {
      expect(linkDisabledLabel(null)).toBeNull();
    });
  });

  describe('canLinkRow', () => {
    it('allows an unlinked row', () => {
      expect(canLinkRow(row())).toBe(true);
    });

    it('refuses a linked row', () => {
      expect(canLinkRow(linkedRow())).toBe(false);
    });

    it('refuses a bill payment', () => {
      expect(canLinkRow(row({ payment_generated: true }))).toBe(false);
    });
  });

  describe('canUnlinkRow', () => {
    it('allows a linked row', () => {
      expect(canUnlinkRow(linkedRow())).toBe(true);
    });

    it('refuses an unlinked row', () => {
      expect(canUnlinkRow(row())).toBe(false);
    });

    it('refuses a linked bill payment', () => {
      expect(canUnlinkRow(linkedRow({}, { payment_generated: true }))).toBe(false);
    });
  });
});
