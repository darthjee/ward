import { BadRequestException } from '@nestjs/common';
import { DebtAccountHandler } from '../../../../src/bank/account-types/debt-account.handler.js';
import { defaultDebtState } from '../../../../src/bank/account-types/debt-details.js';
import type { DebtDetailsDto } from '../../../../src/bank/account-types/dto/debt-details.dto.js';
import { DebtDetails } from '../../../../src/bank/entities/debt-details.entity.js';
import { todayUtc } from '../../../../src/bank/ledger-date.js';
import { buildAccount } from '../../../support/bank/account.js';
import { BRL, debt, stored } from '../../../support/bank/account-types/debt-account-handler.fixtures.js';

describe('DebtAccountHandler', () => {
  const handler = new DebtAccountHandler();

  it('serves debt and carries a ledger', () => {
    expect(handler.type).toBe('debt');
    expect(handler.carriesLedger).toBe(true);
  });

  it('has no account-level rule (any opening balance)', () => {
    expect(() => handler.validateAccount()).not.toThrow();
  });

  describe('validateCreate', () => {
    it('uses the defaults without a debt object', () => {
      expect(handler.validateCreate(undefined, BRL)).toEqual(defaultDebtState());
      expect(defaultDebtState()).toEqual({
        interestRate: null,
        interestPeriod: null,
        instalmentAmount: null,
        instalmentFrequency: 'monthly',
        dueDay: null,
        dueMonth: null,
        instalmentCount: null,
        billsFrom: null,
        showInCalendar: true,
        payingAccountId: null,
      });
    });

    it('accepts a full yearly debt and parses the amount in the account currency', () => {
      expect(handler.validateCreate(debt({
        interest_rate: '1.99',
        interest_period: 'yearly',
        instalment_amount: '500.5',
        instalment_frequency: 'yearly',
        due_day: 31,
        due_month: 12,
        instalment_count: 1,
      }), BRL)).toEqual({
        interestRate: '1.99',
        interestPeriod: 'yearly',
        instalmentAmount: 50050n,
        instalmentFrequency: 'yearly',
        dueDay: 31,
        dueMonth: 12,
        instalmentCount: 1,
        billsFrom: todayUtc(new Date()),
        showInCalendar: true,
        payingAccountId: null,
      });
    });

    it('parses the amount against a zero-decimal currency', () => {
      expect(handler.validateCreate(debt({ instalment_amount: '500' }), { currency: 'JPY' })).toMatchObject({
        instalmentAmount: 500n,
      });
      expect(() => handler.validateCreate(debt({ instalment_amount: '500.5' }), { currency: 'JPY' })).toThrow(
        BadRequestException,
      );
    });

    it.each([
      ['a rate without a period', { interest_rate: '1' }],
      ['a period without a rate', { interest_period: 'monthly' }],
      ['yearly without due_month', { instalment_frequency: 'yearly' }],
      ['due_month with monthly', { due_month: 3 }],
      ['due_month with an explicit monthly', { instalment_frequency: 'monthly', due_month: 3 }],
      ['a zero instalment amount', { instalment_amount: '0' }],
      ['a negative instalment amount', { instalment_amount: '-1.00' }],
      ['an instalment amount with too many decimals', { instalment_amount: '1.001' }],
      ['an instalment amount over the bound', { instalment_amount: '100000000000.01' }],
      ['a malformed instalment amount', { instalment_amount: 'abc' }],
    ])('rejects %s with a 400', (_label, fields) => {
      expect(() => handler.validateCreate(debt(fields as Partial<DebtDetailsDto>), BRL)).toThrow(BadRequestException);
    });

    it('accepts a zero rate with a period and the amount bound itself', () => {
      expect(handler.validateCreate(debt({ interest_rate: '0', interest_period: 'monthly' }), BRL)).toMatchObject({
        interestRate: '0',
      });
      expect(handler.validateCreate(debt({ instalment_amount: '100000000000.00' }), BRL)).toMatchObject({
        instalmentAmount: 10n ** 13n,
      });
    });
  });

  describe('loadDetails', () => {
    it('loads every row in one query, keyed by account id', async () => {
      const rows = [stored({}), Object.assign(stored(), { accountId: 2 })];
      const find = jest.fn(async () => rows);
      const manager = { getRepository: jest.fn(() => ({ find })) };

      const details = await handler.loadDetails([1, 2], manager as never);

      expect(find).toHaveBeenCalledTimes(1);
      expect(manager.getRepository).toHaveBeenCalledWith(DebtDetails);
      expect([...details.keys()]).toEqual([1, 2]);
    });

    it('skips the query for no accounts', async () => {
      const manager = { getRepository: jest.fn() };

      await expect(handler.loadDetails([], manager as never)).resolves.toEqual(new Map());
      expect(manager.getRepository).not.toHaveBeenCalled();
    });
  });

  describe('saveDetails', () => {
    it('upserts the row keyed by the account id', async () => {
      const save = jest.fn(async (row: unknown) => row);
      const manager = { getRepository: jest.fn(() => ({ save })) };

      await handler.saveDetails(buildAccount({ id: 42 }), { ...defaultDebtState(), dueDay: 5 }, manager as never);

      expect(manager.getRepository).toHaveBeenCalledWith(DebtDetails);
      expect(save).toHaveBeenCalledWith({ ...defaultDebtState(), dueDay: 5, accountId: 42 });
    });

    it('saves the defaults when nothing was prepared', async () => {
      const save = jest.fn(async (row: unknown) => row);
      const manager = { getRepository: () => ({ save }) };

      await handler.saveDetails(buildAccount({ id: 42 }), undefined, manager as never);

      expect(save).toHaveBeenCalledWith({ ...defaultDebtState(), accountId: 42 });
    });
  });

  describe('serialize', () => {
    it('serializes snake_case, with the amount in the currency exponent and the rate normalised', () => {
      expect(handler.serialize(stored(), buildAccount({ currency: 'BRL' }))).toEqual({
        interest_rate: '1.99',
        interest_period: 'monthly',
        instalment_amount: '500.00',
        instalment_frequency: 'yearly',
        due_day: 10,
        due_month: 3,
        instalment_count: 12,
        bills_from: null,
        show_in_calendar: true,
        paying_account: null,
      });
      expect(handler.serialize(stored({ instalmentAmount: 500n }), buildAccount({ currency: 'JPY' })))
        .toMatchObject({ instalment_amount: '500' });
    });

    it('returns unset fields as null (and the defaults without a row)', () => {
      expect(handler.serialize(undefined, buildAccount())).toEqual({
        interest_rate: null,
        interest_period: null,
        instalment_amount: null,
        instalment_frequency: 'monthly',
        due_day: null,
        due_month: null,
        instalment_count: null,
        bills_from: null,
        show_in_calendar: true,
        paying_account: null,
      });
    });
  });
});
