import { BadRequestException } from '@nestjs/common';
import { CreditCardAccountHandler } from '../../../src/bank/account-types/credit-card-account.handler.js';
import { defaultCreditCardState, type CreditCardState } from '../../../src/bank/account-types/credit-card-details.js';
import { Account } from '../../../src/bank/entities/account.entity.js';
import { CreditCardDetails } from '../../../src/bank/entities/credit-card-details.entity.js';
import { buildAccount } from '../../support/bank/account.js';

function stored(overrides: Partial<CreditCardState> = {}): CreditCardDetails {
  return Object.assign(new CreditCardDetails(), {
    accountId: 1,
    ...defaultCreditCardState(),
    closingDay: 25,
    dueDay: 5,
    billsFrom: '2026-01-01',
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  });
}

describe('CreditCardAccountHandler', () => {
  const handler = new CreditCardAccountHandler();

  it('serves credit_card with a ledger and a schedule', () => {
    expect(handler.type).toBe('credit_card');
    expect(handler.carriesLedger).toBe(true);
    expect(handler.hasSchedule).toBe(true);
  });

  describe('validateAccount', () => {
    it('accepts a zero opening balance', () => {
      expect(() => handler.validateAccount(buildAccount({ type: 'credit_card', openingBalance: 0n }))).not.toThrow();
    });

    it.each([1n, -1n])('rejects the opening balance %p with a 400', (openingBalance) => {
      expect(() => handler.validateAccount(buildAccount({ type: 'credit_card', openingBalance }))).toThrow(
        new BadRequestException('opening_balance must be 0 on credit_card accounts'),
      );
    });
  });

  describe('validateCreate', () => {
    it('uses the default details without a credit_card object', () => {
      expect(handler.validateCreate(undefined)).toEqual(defaultCreditCardState());
    });

    it('accepts a cycle and defaults bills_from', () => {
      expect(handler.validateCreate({ closing_day: 31, due_day: 10 })).toMatchObject({
        closingDay: 31,
        dueDay: 10,
        billsFrom: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
      });
    });

    it.each([[{ closing_day: 1 }], [{ due_day: 1 }]])('rejects a single day %p', (fields) => {
      expect(() => handler.validateCreate(fields)).toThrow(BadRequestException);
    });
  });

  describe('validateUpdate', () => {
    it('keeps the stored state when no credit_card object is sent', () => {
      expect(handler.validateUpdate(undefined, stored())).toEqual({
        ...defaultCreditCardState(),
        closingDay: 25,
        dueDay: 5,
        billsFrom: '2026-01-01',
      });
    });

    it('falls back to the defaults without a stored row', () => {
      expect(handler.validateUpdate({ show_in_calendar: false }, undefined)).toEqual({
        ...defaultCreditCardState(),
        showInCalendar: false,
      });
    });

    it('accepts one day alone when the other is stored', () => {
      expect(handler.validateUpdate({ due_day: 8 }, stored())).toMatchObject({ closingDay: 25, dueDay: 8 });
    });

    it.each([[{ closing_day: null }], [{ due_day: null }]])('rejects clearing one stored day %p', (fields) => {
      expect(() => handler.validateUpdate(fields, stored())).toThrow(BadRequestException);
    });

    it('clears both days together, keeping bills_from', () => {
      expect(handler.validateUpdate({ closing_day: null, due_day: null }, stored())).toMatchObject({
        closingDay: null,
        dueDay: null,
        billsFrom: '2026-01-01',
      });
    });
  });

  describe('loadDetails', () => {
    it('loads every row in one query, with the paying account refs', async () => {
      const rows = [stored({ payingAccountId: 9 }), Object.assign(stored(), { accountId: 2 })];
      const find = jest.fn(async () => rows);
      const findAccounts = jest.fn(async () => [{ id: 9, name: 'Checking' }]);
      const manager = {
        getRepository: jest.fn((entity: unknown) => ({ find: entity === Account ? findAccounts : find })),
      };

      const details = await handler.loadDetails([1, 2], manager as never);

      expect(find).toHaveBeenCalledTimes(1);
      expect(findAccounts).toHaveBeenCalledTimes(1);
      expect([...details.keys()]).toEqual([1, 2]);
      expect(handler.serialize(details.get(1)).paying_account).toEqual({ id: 9, name: 'Checking' });
      expect(handler.serialize(details.get(2)).paying_account).toBeNull();
    });

    it('skips the query for no accounts', async () => {
      const manager = { getRepository: jest.fn() };

      await expect(handler.loadDetails([], manager as never)).resolves.toEqual(new Map());
      expect(manager.getRepository).not.toHaveBeenCalled();
    });
  });

  describe('saveDetails', () => {
    it('writes a default row when nothing was prepared', async () => {
      const save = jest.fn(async (row: unknown) => row);
      const manager = { getRepository: jest.fn(() => ({ save })) };

      await handler.saveDetails(buildAccount({ id: 42 }), undefined, manager as never);

      expect(manager.getRepository).toHaveBeenCalledWith(CreditCardDetails);
      expect(save).toHaveBeenCalledWith({ ...defaultCreditCardState(), accountId: 42 });
    });
  });

  describe('serialize', () => {
    it('returns the defaults without a row', () => {
      expect(handler.serialize(undefined)).toEqual({
        closing_day: null,
        due_day: null,
        bills_from: null,
        show_in_calendar: true,
        paying_account: null,
      });
    });
  });
});
