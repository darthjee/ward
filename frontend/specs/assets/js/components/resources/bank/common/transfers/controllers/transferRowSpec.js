import {
  counterpartAmountHint, counterpartHref, counterpartLockHint, counterpartOf, isCounterpartLocked,
  isBillPaymentPair, isLinked, isPairLocked, scheduleIdOf, transferOf,
} from '../../../../../../../../../assets/js/components/resources/bank/common/transfers/controllers/transferRow.js';
import linkedRow from '../../../../../../../../support/linkedRow.js';

const FINISHED = { id: 1, status: 'finished', statement_date: '2026-03-31' };
const CONTEXT = { kind: 'personal' };

describe('transferRow', () => {
  describe('transferOf', () => {
    it('returns the transfer of a linked row', () => {
      expect(transferOf(linkedRow()).id).toBe(3);
    });

    [
      ['a null transfer', { transfer: null }],
      ['a missing transfer', {}],
      ['no row', null],
    ].forEach(([label, row]) => {
      it(`returns null for ${label}`, () => {
        expect(transferOf(row)).toBeNull();
        expect(isLinked(row)).toBeFalse();
        expect(counterpartOf(row)).toBeNull();
        expect(isCounterpartLocked(row)).toBeFalse();
      });
    });
  });

  describe('scheduleIdOf', () => {
    it('reads the schedule of a generated pair', () => {
      expect(scheduleIdOf(linkedRow({}, {}, { schedule_id: 4 }))).toBe(4);
    });

    it('is null for a manual, cached or unlinked row', () => {
      expect(scheduleIdOf(linkedRow({}, {}, { schedule_id: null }))).toBeNull();
      expect(scheduleIdOf(linkedRow())).toBeNull();
      expect(scheduleIdOf({ id: 1, transfer: null })).toBeNull();
    });
  });

  describe('isLinked', () => {
    it('is true for a linked row', () => {
      expect(isLinked(linkedRow())).toBeTrue();
    });
  });

  describe('isBillPaymentPair', () => {
    [
      ['a linked payment-generated row', linkedRow({}, { payment_generated: true }), true],
      ['a linked manual row', linkedRow({}, { payment_generated: false }), false],
      ['a linked row without the flag', linkedRow(), false],
      ['a charge row', { payment_generated: true, transfer: null }, false],
      ['a payment-generated row without transfer', { payment_generated: true }, false],
      ['no row', null, false],
    ].forEach(([label, row, expected]) => {
      it(`is ${expected} for ${label}`, () => {
        expect(isBillPaymentPair(row)).toBe(expected);
      });
    });
  });

  describe('isPairLocked', () => {
    [
      ['a cleared row', linkedRow({}, { reconciliation: FINISHED }), true],
      ['a cleared counterpart', linkedRow({ cleared: true }), true],
      ['an archived counterpart', linkedRow({ account_archived: true }), true],
      ['an open pair', linkedRow(), false],
      ['an unlinked row', { reconciliation: null }, false],
      ['a row on an open statement', linkedRow({}, { reconciliation: { id: 1, status: 'open' } }), false],
    ].forEach(([label, row, expected]) => {
      it(`is ${expected} for ${label}`, () => {
        expect(isPairLocked(row)).toBe(expected);
      });
    });
  });

  describe('counterpartHref', () => {
    [
      ['regular', '/bank/accounts'],
      ['debt', '/bank/debts'],
      ['investment', '/bank/investments'],
      ['provider_expense', '/bank/providers'],
    ].forEach(([type, base]) => {
      it(`links to the ${type} section`, () => {
        expect(counterpartHref(linkedRow({ account_type: type }), CONTEXT)).toBe(`#${base}/2?page=1`);
      });
    });

    it('keeps the organization context', () => {
      expect(counterpartHref(linkedRow(), { kind: 'organization', orgId: 5 }))
        .toBe('#/orgs/5/bank/accounts/2?page=1');
    });

    [
      ['an unknown type', linkedRow({ account_type: 'other' })],
      ['a missing type', linkedRow({ account_type: undefined })],
      ['an unlinked row', {}],
    ].forEach(([label, row]) => {
      it(`is undefined for ${label}`, () => {
        expect(counterpartHref(row, CONTEXT)).toBeUndefined();
      });
    });
  });

  describe('counterpartLockHint', () => {
    it('tells the counterpart is cleared', () => {
      expect(counterpartLockHint(linkedRow({ cleared: true })))
        .toBe('Locked — the other side, in Savings, is cleared.');
    });

    it('tells the counterpart is archived', () => {
      expect(counterpartLockHint(linkedRow({ account_archived: true })))
        .toBe('Locked — the other side, in Savings, is archived.');
    });

    it('gives cleared precedence', () => {
      expect(counterpartLockHint(linkedRow({ cleared: true, account_archived: true }))).toContain('cleared');
    });

    it('is null for an open or missing counterpart', () => {
      expect(counterpartLockHint(linkedRow())).toBeNull();
      expect(counterpartLockHint({})).toBeNull();
    });
  });

  describe('counterpartAmountHint', () => {
    it('names the counterpart', () => {
      expect(counterpartAmountHint(linkedRow())).toBe('Also updates Savings.');
    });
  });
});
