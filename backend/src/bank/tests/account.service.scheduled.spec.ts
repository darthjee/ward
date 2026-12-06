import { BadRequestException } from '@nestjs/common';
import { buildAccount, PERSONAL } from './account.test-support.js';
import { ErrorCodes } from '../../core/http/error-codes.js';
import { defaultDebtState } from '../account-types/debt-details.js';
import { defaultProviderExpenseState } from '../account-types/provider-expense-details.js';
import { AccountService } from '../account.service.js';
import { codeOf, createDto, setupAccountService, STORED_DEBT, updateDto } from './support/account-service-setup.js';
import type { CreateAccountDto } from '../dto/create-account.dto.js';

describe('AccountService with debt accounts', () => {
  describe('create', () => {
    it('creates a debt with a defaults details row when no debt object is sent', async () => {
      const { service, detailsSave } = setupAccountService({ type: 'debt', account: buildAccount({ type: 'debt' }), details: [] });

      const result = await service.create(PERSONAL, createDto({ type: 'debt' }));

      expect(detailsSave).toHaveBeenCalledWith({ ...defaultDebtState(), accountId: 99 });
      expect(result.type).toBe('debt');
      expect(result.debt).toMatchObject({ instalment_frequency: 'monthly', interest_rate: null });
    });

    it('parses the instalment amount in the new account currency', async () => {
      const { service, detailsSave } = setupAccountService({ type: 'debt' });

      await service.create(PERSONAL, createDto({
        type: 'debt',
        currency: 'JPY',
        debt: { instalment_amount: '500' },
      } as Partial<CreateAccountDto>));

      expect(detailsSave).toHaveBeenCalledWith(expect.objectContaining({ instalmentAmount: 500n }));
    });

    it('rejects a debt object on a regular account with a 400, before saving', async () => {
      const { service, accountSave } = setupAccountService({ type: 'debt' });

      await expect(service.create(PERSONAL, createDto({ debt: {} } as Partial<CreateAccountDto>))).rejects.toThrow(
        BadRequestException,
      );
      expect(accountSave).not.toHaveBeenCalled();
    });

    it('rejects a broken paired rule with a 400', async () => {
      const { service } = setupAccountService({ type: 'debt' });

      await expect(service.create(PERSONAL, createDto({
        type: 'debt',
        debt: { interest_rate: '1' },
      } as Partial<CreateAccountDto>))).rejects.toThrow(BadRequestException);
    });
  });

  describe('update', () => {
    it('merges the debt object onto the stored details', async () => {
      const { service, detailsSave } = setupAccountService({ type: 'debt' });

      await service.update(PERSONAL, 1, updateDto({ debt: { interest_rate: '2.5' } }));

      expect(detailsSave).toHaveBeenCalledWith(expect.objectContaining({
        accountId: 1,
        interestRate: '2.5',
        interestPeriod: 'monthly',
        instalmentAmount: 50000n,
        dueMonth: 3,
      }));
    });

    it('rejects clearing only the period, on the merged state', async () => {
      const { service, detailsSave } = setupAccountService({ type: 'debt' });

      await expect(service.update(PERSONAL, 1, updateDto({ debt: { interest_period: null } }))).rejects.toThrow(
        BadRequestException,
      );
      expect(detailsSave).not.toHaveBeenCalled();
    });

    it('rejects a debt object on a regular account with a 400', async () => {
      const { service } = setupAccountService({ type: 'debt', account: buildAccount() });

      await expect(service.update(PERSONAL, 1, updateDto({ debt: {} }))).rejects.toThrow(BadRequestException);
    });

    it('answers 409 for any debt field on an archived debt, even an invalid one', async () => {
      const { service } = setupAccountService({ type: 'debt', account: buildAccount({ type: 'debt', archivedAt: new Date() }) });

      expect(await codeOf(service.update(PERSONAL, 1, updateDto({ debt: { interest_period: null } })))).toBe(
        ErrorCodes.ACCOUNT_ARCHIVED,
      );
    });

    it('renames an archived debt without touching its details', async () => {
      const { service, detailsSave } = setupAccountService({ type: 'debt', account: buildAccount({ type: 'debt', archivedAt: new Date() }) });

      await service.update(PERSONAL, 1, updateDto({ name: 'Old loan' }));

      expect(detailsSave).toHaveBeenCalledWith(expect.objectContaining({ instalmentAmount: 50000n, dueMonth: 3 }));
    });

    it('rescales the stored instalment amount on a currency change', async () => {
      const { service, detailsSave, accountSave } = setupAccountService({ type: 'debt' });

      await service.update(PERSONAL, 1, updateDto({ currency: 'JPY' }));

      expect(accountSave).toHaveBeenCalledWith(expect.objectContaining({ currency: 'JPY', openingBalance: 1000n }));
      expect(detailsSave).toHaveBeenCalledWith(expect.objectContaining({ instalmentAmount: 500n }));
    });

    it('rejects a currency change that cannot represent the instalment amount (12.50 BRL to JPY)', async () => {
      const { service, detailsSave } = setupAccountService({ type: 'debt', account: buildAccount({ type: 'debt' }), details: [{ ...STORED_DEBT, instalmentAmount: 1250n }] });

      await expect(service.update(PERSONAL, 1, updateDto({ currency: 'JPY' }))).rejects.toThrow(BadRequestException);
      expect(detailsSave).not.toHaveBeenCalled();
    });

    it('parses a sent instalment amount in the new currency instead of rescaling', async () => {
      const { service, detailsSave } = setupAccountService({ type: 'debt', account: buildAccount({ type: 'debt' }), details: [{ ...STORED_DEBT, instalmentAmount: 1250n }] });

      await service.update(PERSONAL, 1, updateDto({ currency: 'JPY', debt: { instalment_amount: '13' } }));

      expect(detailsSave).toHaveBeenCalledWith(expect.objectContaining({ instalmentAmount: 13n }));
    });

    it('keeps the 409 currency lock ahead of the rescale', async () => {
      const { service, balances } = setupAccountService({ type: 'debt', account: buildAccount({ type: 'debt' }), details: [{ ...STORED_DEBT, instalmentAmount: 1250n }] });
      balances.hasTransactions.mockResolvedValue(true);

      expect(await codeOf(service.update(PERSONAL, 1, updateDto({ currency: 'JPY' })))).toBe(ErrorCodes.CURRENCY_LOCKED);
    });
  });

  describe('responses', () => {
    const DEBT_RESPONSE = {
      interest_rate: '1.99',
      interest_period: 'monthly',
      instalment_amount: '500.00',
      instalment_frequency: 'yearly',
      due_day: 10,
      due_month: 3,
      instalment_count: null,
      bills_from: null,
      show_in_calendar: true,
      paying_account: null,
    };

    it('lists debts with their debt object, loading details in one query', async () => {
      const { service, accountRepository, detailsFind } = setupAccountService({ type: 'debt' });

      const result = await service.list(PERSONAL, { type: 'debt' });

      expect(accountRepository.find).toHaveBeenCalledWith(expect.objectContaining({
        where: expect.objectContaining({ type: 'debt' }),
      }));
      expect(detailsFind).toHaveBeenCalledTimes(1);
      expect(result[0].debt).toEqual(DEBT_RESPONSE);
    });

    it('returns the debt object on the detail, archive and unarchive responses', async () => {
      const { service } = setupAccountService({ type: 'debt' });

      expect((await service.find(PERSONAL, 1)).debt).toEqual(DEBT_RESPONSE);
      expect((await service.archive(PERSONAL, 1)).debt).toEqual(DEBT_RESPONSE);
      expect((await service.unarchive(PERSONAL, 1)).debt).toEqual(DEBT_RESPONSE);
    });

    it('never adds a debt object to a regular account', async () => {
      const { service, detailsFind } = setupAccountService({ type: 'debt', account: buildAccount() });

      expect(await service.find(PERSONAL, 1)).not.toHaveProperty('debt');
      expect(detailsFind).not.toHaveBeenCalled();
    });
  });
});

describe('AccountService with provider-expense accounts', () => {
  describe('create', () => {
    it('creates a provider account with a defaults details row when no object is sent', async () => {
      const { service, detailsSave } = setupAccountService({ type: 'provider_expense', account: buildAccount({ type: 'provider_expense' }), details: [] });

      const result = await service.create(PERSONAL, createDto({ type: 'provider_expense' }));

      expect(detailsSave).toHaveBeenCalledWith({ ...defaultProviderExpenseState(), accountId: 99 });
      expect(result.type).toBe('provider_expense');
      expect(result.provider_expense).toEqual({ for_accountant: true, provider_tax_id: null });
    });

    it.each([
      ['a regular', undefined],
      ['a debt', 'debt'],
      ['an investment', 'investment'],
    ])('rejects a provider_expense object on %s account with a 400, before saving', async (_label, type) => {
      const { service, accountSave } = setupAccountService({ type: 'provider_expense' });

      await expect(service.create(PERSONAL, createDto({ type, provider_expense: {} } as Partial<CreateAccountDto>)))
        .rejects.toThrow(BadRequestException);
      expect(accountSave).not.toHaveBeenCalled();
    });

    it('rejects a debt object on a provider account with a 400', async () => {
      const { service, accountSave } = setupAccountService({ type: 'provider_expense' });

      await expect(service.create(PERSONAL, createDto({ type: 'provider_expense', debt: {} } as Partial<CreateAccountDto>)))
        .rejects.toThrow(BadRequestException);
      expect(accountSave).not.toHaveBeenCalled();
    });
  });

  describe('update', () => {
    it('merges the provider_expense object onto the stored details', async () => {
      const { service, detailsSave } = setupAccountService({ type: 'provider_expense' });

      await service.update(PERSONAL, 1, updateDto({ provider_expense: { for_accountant: false } }));

      expect(detailsSave).toHaveBeenCalledWith({ accountId: 1, forAccountant: false, providerTaxId: '12.345.678/0001-90' });
    });

    it('rejects a provider_expense object on a regular account with a 400', async () => {
      const { service } = setupAccountService({ type: 'provider_expense', account: buildAccount() });

      await expect(service.update(PERSONAL, 1, updateDto({ provider_expense: {} }))).rejects.toThrow(BadRequestException);
    });

    it('rescales the provider bills on a currency change, keeping the details', async () => {
      const { service, detailsSave, billsRepo } = setupAccountService({ type: 'provider_expense' });

      await service.update(PERSONAL, 1, updateDto({ currency: 'JPY' }));

      expect(detailsSave).toHaveBeenCalledWith({ accountId: 1, forAccountant: true, providerTaxId: '12.345.678/0001-90' });
      expect(billsRepo.find).toHaveBeenCalledWith({ where: { providerAccountId: 1 }, lock: { mode: 'pessimistic_write' } });
    });
  });

  describe('schedule validator gate', () => {
    const scheduleCheck = () => ({ validate: jest.fn(async () => undefined) });

    it('never runs the schedule validator for a provider, on create or update', async () => {
      const schedule = scheduleCheck();
      const { service } = setupAccountService({ type: 'provider_expense', schedule });

      await service.create(PERSONAL, createDto({ type: 'provider_expense' }));
      await service.update(PERSONAL, 1, updateDto({ currency: 'JPY' }));

      expect(schedule.validate).not.toHaveBeenCalled();
    });

    it('still runs the schedule validator for a debt, on create and update', async () => {
      const schedule = scheduleCheck();
      const { service } = setupAccountService({ type: 'debt', schedule });

      await service.create(PERSONAL, createDto({ type: 'debt' }));
      await service.update(PERSONAL, 1, updateDto({ name: 'Renamed' }));

      expect(schedule.validate).toHaveBeenCalledTimes(2);
      expect(schedule.validate).toHaveBeenLastCalledWith(PERSONAL, expect.objectContaining({ currencyChanged: false }));
    });
  });

  describe('responses', () => {
    it('lists provider accounts with their provider_expense object, loading details in one query', async () => {
      const { service, detailsFind } = setupAccountService({ type: 'provider_expense' });

      const result = await service.list(PERSONAL, { type: 'provider_expense' });

      expect(detailsFind).toHaveBeenCalledTimes(1);
      expect(result[0].provider_expense).toEqual({
        for_accountant: true,
        provider_tax_id: '12.345.678/0001-90',
      });
    });

    it('lists provider accounts with their bills_summary from one listExtras call', async () => {
      const { service, registry } = setupAccountService({ type: 'provider_expense' });
      const listExtras = jest.spyOn(registry, 'listExtras');

      const [result] = await service.list(PERSONAL, { type: 'provider_expense' });

      expect(listExtras).toHaveBeenCalledTimes(1);
      expect(result.bills_summary).toEqual({ count: 0, monthly: '0.00', yearly: '0.00' });
    });

    it('lists regular accounts without a bills_summary', async () => {
      const { service } = setupAccountService({ type: 'provider_expense', account: buildAccount() });

      expect((await service.list(PERSONAL))[0]).not.toHaveProperty('bills_summary');
    });

    it.each([
      ['find', (service: AccountService) => service.find(PERSONAL, 1)],
      ['create', (service: AccountService) => service.create(PERSONAL, createDto({ type: 'provider_expense' }))],
      ['update', (service: AccountService) => service.update(PERSONAL, 1, updateDto({ name: 'Renamed' }))],
      ['archive', (service: AccountService) => service.archive(PERSONAL, 1)],
      ['unarchive', (service: AccountService) => service.unarchive(PERSONAL, 1)],
    ])('never adds a bills_summary on %s', async (_label, call) => {
      const { service, registry } = setupAccountService({ type: 'provider_expense' });
      const listExtras = jest.spyOn(registry, 'listExtras');

      expect(await call(service)).not.toHaveProperty('bills_summary');
      expect(listExtras).not.toHaveBeenCalled();
    });

    it('never adds a provider_expense object to a regular account', async () => {
      const { service, detailsFind } = setupAccountService({ type: 'provider_expense', account: buildAccount() });

      expect(await service.find(PERSONAL, 1)).not.toHaveProperty('provider_expense');
      expect(detailsFind).not.toHaveBeenCalled();
    });
  });
});
