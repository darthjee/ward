import { BadRequestException } from '@nestjs/common';
import { defaultDebtState } from '../../../../src/bank/account-types/debt-details.js';
import type { CreateAccountDto } from '../../../../src/bank/accounts/dto/create-account.dto.js';
import { ErrorCodes } from '../../../../src/core/http/error-codes.js';
import { buildAccount, PERSONAL } from '../../../support/bank/account.js';
import { codeOf, createDto, setupAccountService, STORED_DEBT, updateDto } from '../../../support/bank/accounts/account-service-setup.js';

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
