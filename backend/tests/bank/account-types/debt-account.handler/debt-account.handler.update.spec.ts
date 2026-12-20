import { BadRequestException } from '@nestjs/common';
import { DebtAccountHandler } from '../../../../src/bank/account-types/debt-account.handler.js';
import { defaultDebtState } from '../../../../src/bank/account-types/debt-details.js';
import { todayUtc } from '../../../../src/bank/ledger-date.js';
import { BRL, debt, stored } from '../../../support/bank/account-types/debt-account-handler.fixtures.js';

describe('DebtAccountHandler', () => {
  const handler = new DebtAccountHandler();

  describe('validateUpdate', () => {
    it('keeps the stored state when no debt object is sent', () => {
      expect(handler.validateUpdate(undefined, stored(), BRL)).toEqual({
        interestRate: '1.9900',
        interestPeriod: 'monthly',
        instalmentAmount: 50000n,
        instalmentFrequency: 'yearly',
        dueDay: 10,
        dueMonth: 3,
        instalmentCount: 12,
        billsFrom: null,
        showInCalendar: true,
        payingAccountId: null,
      });
    });

    it('falls back to the defaults when there is no stored row', () => {
      expect(handler.validateUpdate(debt({ due_day: 5 }), undefined, BRL)).toEqual({
        ...defaultDebtState(),
        dueDay: 5,
        billsFrom: todayUtc(new Date()),
      });
    });

    it('merges partially: omitted fields are unchanged', () => {
      expect(handler.validateUpdate(debt({ interest_rate: '2.5', due_day: 1 }), stored(), BRL)).toMatchObject({
        interestRate: '2.5',
        interestPeriod: 'monthly',
        instalmentAmount: 50000n,
        dueDay: 1,
        dueMonth: 3,
      });
    });

    it('clears fields sent as null', () => {
      expect(handler.validateUpdate(debt({
        interest_rate: null,
        interest_period: null,
        instalment_amount: null,
        due_day: null,
        instalment_count: null,
      }), stored(), BRL)).toMatchObject({
        interestRate: null,
        interestPeriod: null,
        instalmentAmount: null,
        dueDay: null,
        instalmentCount: null,
      });
    });

    it('rejects clearing only one of rate and period (merged state)', () => {
      expect(() => handler.validateUpdate(debt({ interest_period: null }), stored(), BRL)).toThrow(BadRequestException);
      expect(() => handler.validateUpdate(debt({ interest_rate: null }), stored(), BRL)).toThrow(BadRequestException);
    });

    it('clears due_month when switching yearly to monthly', () => {
      expect(handler.validateUpdate(debt({ instalment_frequency: 'monthly' }), stored(), BRL)).toMatchObject({
        instalmentFrequency: 'monthly',
        dueMonth: null,
      });
      expect(handler.validateUpdate(debt({ instalment_frequency: 'monthly', due_month: null }), stored(), BRL))
        .toMatchObject({ dueMonth: null });
    });

    it('rejects a non-null due_month with a merged monthly frequency', () => {
      expect(() => handler.validateUpdate(debt({ instalment_frequency: 'monthly', due_month: 4 }), stored(), BRL))
        .toThrow(BadRequestException);
      expect(() => handler.validateUpdate(debt({ due_month: 4 }), stored({ instalmentFrequency: 'monthly', dueMonth: null }), BRL))
        .toThrow(BadRequestException);
    });

    it('requires due_month when switching monthly to yearly', () => {
      const monthly = stored({ instalmentFrequency: 'monthly', dueMonth: null });

      expect(() => handler.validateUpdate(debt({ instalment_frequency: 'yearly' }), monthly, BRL)).toThrow(BadRequestException);
      expect(handler.validateUpdate(debt({ instalment_frequency: 'yearly', due_month: 1 }), monthly, BRL)).toMatchObject({
        instalmentFrequency: 'yearly',
        dueMonth: 1,
      });
    });

    it('rejects clearing due_month on a yearly debt', () => {
      expect(() => handler.validateUpdate(debt({ due_month: null }), stored(), BRL)).toThrow(BadRequestException);
    });

    it('rescales the stored instalment amount when the currency changes', () => {
      expect(handler.validateUpdate(undefined, stored({ instalmentAmount: 50000n }), {
        currency: 'JPY',
        previousCurrency: 'BRL',
      })).toMatchObject({ instalmentAmount: 500n });
      expect(handler.validateUpdate(undefined, stored({ instalmentAmount: 500n }), {
        currency: 'BRL',
        previousCurrency: 'JPY',
      })).toMatchObject({ instalmentAmount: 50000n });
    });

    it('rejects an unrepresentable rescale (12.50 BRL to JPY)', () => {
      expect(() => handler.validateUpdate(undefined, stored({ instalmentAmount: 1250n }), {
        currency: 'JPY',
        previousCurrency: 'BRL',
      })).toThrow(BadRequestException);
    });

    it('does not rescale an instalment amount replaced in the same request', () => {
      expect(handler.validateUpdate(debt({ instalment_amount: '13' }), stored({ instalmentAmount: 1250n }), {
        currency: 'JPY',
        previousCurrency: 'BRL',
      })).toMatchObject({ instalmentAmount: 13n });
    });

    it('keeps a null instalment amount on a currency change', () => {
      expect(handler.validateUpdate(undefined, stored({ instalmentAmount: null }), {
        currency: 'JPY',
        previousCurrency: 'BRL',
      })).toMatchObject({ instalmentAmount: null });
    });
  });
});
