import { BadRequestException } from '@nestjs/common';
import {
  assertCreditCardPairs,
  creditCardStateOf,
  defaultCreditCardState,
  mergeCreditCardState,
  serializeCreditCardState,
  type CreditCardState,
} from '../../../src/bank/account-types/credit-card-details.js';
import type { CreditCardDetailsDto } from '../../../src/bank/account-types/dto/credit-card-details.dto.js';

const TODAY = '2026-05-10';

const card = (fields: Partial<CreditCardDetailsDto>): CreditCardDetailsDto => fields as CreditCardDetailsDto;

const state = (overrides: Partial<CreditCardState> = {}): CreditCardState => ({
  closingDay: 25,
  dueDay: 5,
  billsFrom: '2026-01-01',
  showInCalendar: true,
  payingAccountId: 3,
  ...overrides,
});

describe('credit card details', () => {
  describe('defaultCreditCardState', () => {
    it('has no cycle, no start, no payer and is shown in the Calendar', () => {
      expect(defaultCreditCardState()).toEqual({
        closingDay: null,
        dueDay: null,
        billsFrom: null,
        showInCalendar: true,
        payingAccountId: null,
      });
    });
  });

  describe('creditCardStateOf', () => {
    it('keeps only the card fields', () => {
      const row = { ...state(), accountId: 1, createdAt: new Date() };

      expect(creditCardStateOf(row)).toEqual(state());
    });

    it('returns the defaults without a row', () => {
      expect(creditCardStateOf(undefined)).toEqual(defaultCreditCardState());
    });
  });

  describe('mergeCreditCardState', () => {
    it('keeps absent fields and does not mutate the base', () => {
      const base = state();

      expect(mergeCreditCardState(base, card({ closing_day: 20 }), TODAY)).toEqual(state({ closingDay: 20 }));
      expect(base).toEqual(state());
    });

    it('sets bills_from to today when the schedule is first enabled', () => {
      const merged = mergeCreditCardState(defaultCreditCardState(), card({ closing_day: 25, due_day: 5 }), TODAY);

      expect(merged).toMatchObject({ closingDay: 25, dueDay: 5, billsFrom: TODAY });
    });

    it.each([['2026-07-01'], [null]])('keeps a sent bills_from of %p when first enabling', (billsFrom) => {
      const sent = card({ closing_day: 25, due_day: 5, bills_from: billsFrom });

      expect(mergeCreditCardState(defaultCreditCardState(), sent, TODAY).billsFrom).toBe(billsFrom);
    });

    it('keeps bills_from when the schedule is cleared and re-enabled', () => {
      const cleared = mergeCreditCardState(state(), card({ closing_day: null, due_day: null }), TODAY);

      expect(cleared).toMatchObject({ closingDay: null, dueDay: null, billsFrom: '2026-01-01' });
      expect(mergeCreditCardState(cleared, card({ closing_day: 1, due_day: 9 }), TODAY).billsFrom).toBe('2026-01-01');
    });

    it.each([29, 30, 31])('stores the day %p unchanged', (day) => {
      const merged = mergeCreditCardState(defaultCreditCardState(), card({ closing_day: day, due_day: day }), TODAY);

      expect(merged).toMatchObject({ closingDay: day, dueDay: day });
    });
  });

  describe('assertCreditCardPairs', () => {
    it.each([
      [25, 5],
      [null, null],
    ])('accepts closing %p with due %p', (closingDay, dueDay) => {
      expect(() => assertCreditCardPairs(state({ closingDay, dueDay }))).not.toThrow();
    });

    it.each([
      [25, null],
      [null, 5],
    ])('rejects closing %p with due %p', (closingDay, dueDay) => {
      expect(() => assertCreditCardPairs(state({ closingDay, dueDay }))).toThrow(
        new BadRequestException('credit_card.closing_day and credit_card.due_day must be set together'),
      );
    });
  });

  describe('serializeCreditCardState', () => {
    it('serializes snake_case with the paying account ref', () => {
      expect(serializeCreditCardState(state(), { id: 3, name: 'Checking' })).toEqual({
        closing_day: 25,
        due_day: 5,
        bills_from: '2026-01-01',
        show_in_calendar: true,
        paying_account: { id: 3, name: 'Checking' },
      });
    });

    it('has a null paying account when none is stored', () => {
      expect(serializeCreditCardState(state({ payingAccountId: null })).paying_account).toBeNull();
    });
  });
});
