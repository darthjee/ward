import { BadRequestException } from '@nestjs/common';
import { defaultProviderExpenseState } from '../../../../src/bank/account-types/provider-expense-details.js';
import { AccountService } from '../../../../src/bank/accounts/account.service.js';
import type { CreateAccountDto } from '../../../../src/bank/accounts/dto/create-account.dto.js';
import { buildAccount, PERSONAL } from '../../../support/bank/account.js';
import { createDto, setupAccountService, updateDto } from '../../../support/bank/accounts/account-service-setup.js';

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
