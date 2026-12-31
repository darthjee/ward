import {
  CYCLE_DAY_ERROR,
  CYCLE_PAIR_ERROR,
  changedCreditCardFields,
  creditCardFieldsFromAccount,
  emptyCreditCardFields,
  validateCreditCardFields,
} from '../../../../../../../../../assets/js/components/resources/bank/credit_cards/pages/controllers/creditCardFormFields.js';
import {
  withBillsFromAutofill,
} from '../../../../../../../../../assets/js/components/resources/bank/common/form/controllers/scheduleFields.js';

const NOW = new Date(2026, 5, 15);

const ACCOUNT = {
  name: 'Visa',
  bank_name: 'Issuer',
  branch: null,
  account_number: '1234',
  currency: 'BRL',
  opening_date: '2026-01-01',
  opening_balance: '0.00',
  notes: null,
  credit_card: {
    closing_day: 3, due_day: 10, bills_from: '2026-01-01', show_in_calendar: false, paying_account: { id: 9, name: 'Main' },
  },
};

function fields(overrides = {}) {
  return {
    ...emptyCreditCardFields('BRL', '2026-06-15'), name: 'Visa', ...overrides,
  };
}

const validate = (overrides, options = {}) => validateCreditCardFields(fields(overrides), { now: NOW, ...options });

describe('creditCardFormFields', () => {
  it('builds the empty form, opening today with a zero balance', () => {
    expect(emptyCreditCardFields('BRL', '2026-06-15')).toEqual(jasmine.objectContaining({
      currency: 'BRL', opening_date: '2026-06-15', opening_balance: '0', closing_day: '', due_day: '',
      bills_from: '', show_in_calendar: true, paying_account_id: '',
    }));
  });

  it('builds the form from an account, reading paying_account.id', () => {
    expect(creditCardFieldsFromAccount(ACCOUNT)).toEqual(jasmine.objectContaining({
      closing_day: '3', due_day: '10', bills_from: '2026-01-01', show_in_calendar: false, paying_account_id: '9',
    }));
  });

  it('builds empty card fields from an account without a cycle', () => {
    expect(creditCardFieldsFromAccount({ name: 'A' })).toEqual(jasmine.objectContaining({
      closing_day: '', due_day: '', bills_from: '', show_in_calendar: true, paying_account_id: '',
    }));
  });

  it('builds the payload with every card key and a zero opening balance', () => {
    expect(validate({ closing_day: '31', due_day: '1', paying_account_id: '9', bills_from: '2026-02-01' }).body).toEqual({
      name: 'Visa', bank_name: null, branch: null, account_number: null, notes: null, currency: 'BRL',
      opening_date: '2026-06-15', opening_balance: '0',
      credit_card: { closing_day: 31, due_day: 1, bills_from: '2026-02-01', show_in_calendar: true, paying_account_id: 9 },
    });
  });

  it('sends null for both days when both are blank', () => {
    expect(validate().body.credit_card).toEqual(jasmine.objectContaining({ closing_day: null, due_day: null }));
  });

  it('puts the pairing error on the missing day', () => {
    expect(validate({ closing_day: '5' })).toEqual({ errors: { due_day: CYCLE_PAIR_ERROR }, body: null });
    expect(validate({ due_day: '5' })).toEqual({ errors: { closing_day: CYCLE_PAIR_ERROR }, body: null });
  });

  ['0', '32', '1.5', 'x'].forEach((day) => {
    it(`rejects the day ${day} without clamping it`, () => {
      expect(validate({ closing_day: day, due_day: day })).toEqual({
        errors: { closing_day: CYCLE_DAY_ERROR, due_day: CYCLE_DAY_ERROR }, body: null,
      });
    });
  });

  it('rejects a malformed Bills from', () => {
    expect(validate({ bills_from: 'soon' }).errors.bills_from).toBeDefined();
  });

  it('carries only the name for an archived card', () => {
    expect(validate({ closing_day: '99' }, { nameOnly: true })).toEqual({ errors: {}, body: { name: 'Visa' } });
  });

  it('fills Bills from on the first due day entry', () => {
    expect(withBillsFromAutofill(fields(), 'due_day', '1', '2026-06-15').bills_from).toBe('2026-06-15');
  });

  it('keeps only the changed keys, never the opening balance', () => {
    const original = validateCreditCardFields(creditCardFieldsFromAccount(ACCOUNT), { now: NOW }).body;
    const changed = validateCreditCardFields({
      ...creditCardFieldsFromAccount(ACCOUNT), currency: 'JPY', closing_day: '4', paying_account_id: '',
    }, { now: NOW }).body;

    expect(changedCreditCardFields(changed, original)).toEqual({
      currency: 'JPY', credit_card: { closing_day: 4, paying_account_id: null },
    });
  });
});
