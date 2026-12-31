import { canTransfer } from '../../../../../../../../assets/js/components/resources/bank/common/transfers/canTransfer.js';

describe('canTransfer', () => {
  ['regular', 'debt', 'investment'].forEach((type) => {
    it(`allows a writer on an active ${type} account`, () => {
      expect(canTransfer({ type, archived_at: null }, { canWrite: true })).toBeTrue();
    });
  });

  [
    ['an archived account', { type: 'regular', archived_at: '2026-01-01' }, true],
    ['a provider expense', { type: 'provider_expense' }, true],
    ['a credit card', { type: 'credit_card' }, true],
    ['a caller who cannot write', { type: 'regular' }, false],
  ].forEach(([label, account, canWrite]) => {
    it(`refuses ${label}`, () => {
      expect(canTransfer(account, { canWrite })).toBeFalse();
    });
  });
});
