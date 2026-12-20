import { BadRequestException } from '@nestjs/common';
import { defaultInvestmentState } from '../../../../src/bank/account-types/investment-details.js';
import type { CreateAccountDto } from '../../../../src/bank/accounts/dto/create-account.dto.js';
import { ErrorCodes } from '../../../../src/core/http/error-codes.js';
import { buildAccount, PERSONAL } from '../../../support/bank/account.js';
import { codeOf, createDto, setupAccountService, updateDto } from '../../../support/bank/accounts/account-service-setup.js';

describe('AccountService with investment accounts', () => {
  describe('create', () => {
    it('creates an investment with an all-null details row when no investment object is sent', async () => {
      const { service, detailsSave } = setupAccountService({ type: 'investment' });

      const result = await service.create(PERSONAL, createDto({ type: 'investment' }));

      expect(detailsSave).toHaveBeenCalledWith({ ...defaultInvestmentState(), accountId: 99 });
      expect(result.type).toBe('investment');
      expect(result.opening_balance).toBe('0.00');
    });

    it('calls validateAccount with the account about to be saved', async () => {
      const { service, investmentHandler } = setupAccountService({ type: 'investment' });
      const validateAccount = jest.spyOn(investmentHandler, 'validateAccount');

      await service.create(PERSONAL, createDto({ type: 'investment', opening_balance: '0' }));

      expect(validateAccount).toHaveBeenCalledWith(expect.objectContaining({ type: 'investment', openingBalance: 0n }));
    });

    it.each(['0', '0.00', '-0'])('accepts the opening balance %p', async (opening) => {
      const { service, accountSave } = setupAccountService({ type: 'investment' });

      await service.create(PERSONAL, createDto({ type: 'investment', opening_balance: opening }));

      expect(accountSave).toHaveBeenCalledWith(expect.objectContaining({ openingBalance: 0n }));
    });

    it.each(['0.01', '-5.00', '100'])('rejects the opening balance %p with a 400, before saving', async (opening) => {
      const { service, manager } = setupAccountService({ type: 'investment' });

      await expect(service.create(PERSONAL, createDto({ type: 'investment', opening_balance: opening }))).rejects.toThrow(
        BadRequestException,
      );
      expect(manager.transaction).not.toHaveBeenCalled();
    });

    it('rejects an investment object on a regular account with a 400', async () => {
      const { service, accountSave } = setupAccountService({ type: 'investment' });

      await expect(service.create(PERSONAL, createDto({ investment: {} } as Partial<CreateAccountDto>))).rejects.toThrow(
        BadRequestException,
      );
      expect(accountSave).not.toHaveBeenCalled();
    });
  });

  describe('update', () => {
    it('merges the investment object onto the stored details', async () => {
      const { service, detailsSave } = setupAccountService({ type: 'investment' });

      await service.update(PERSONAL, 1, updateDto({ investment: { yield_rate: '3' } }));

      expect(detailsSave).toHaveBeenCalledWith(expect.objectContaining({
        accountId: 1,
        kind: 'fixed_income',
        yieldRate: '3',
        yieldPeriod: 'monthly',
      }));
    });

    it('rejects clearing only the period, on the merged state', async () => {
      const { service, detailsSave } = setupAccountService({ type: 'investment' });

      await expect(service.update(PERSONAL, 1, updateDto({ investment: { yield_period: null } }))).rejects.toThrow(
        BadRequestException,
      );
      expect(detailsSave).not.toHaveBeenCalled();
    });

    it.each(['0', '0.00'])('accepts the opening balance %p', async (opening) => {
      const { service } = setupAccountService({ type: 'investment' });

      await expect(service.update(PERSONAL, 1, updateDto({ opening_balance: opening }))).resolves.toBeDefined();
    });

    it('rejects a non-zero opening balance with a 400, before saving', async () => {
      const { service, accountSave } = setupAccountService({ type: 'investment' });

      await expect(service.update(PERSONAL, 1, updateDto({ opening_balance: '1.00' }))).rejects.toThrow(BadRequestException);
      expect(accountSave).not.toHaveBeenCalled();
    });

    it('calls validateAccount on PATCH too', async () => {
      const { service, investmentHandler } = setupAccountService({ type: 'investment' });
      const validateAccount = jest.spyOn(investmentHandler, 'validateAccount');

      await service.update(PERSONAL, 1, updateDto({ notes: 'n' }));

      expect(validateAccount).toHaveBeenCalledTimes(1);
    });

    it('answers 409 for a non-zero opening balance on an archived investment', async () => {
      const { service } = setupAccountService({ type: 'investment', account: buildAccount({ type: 'investment', openingBalance: 0n, archivedAt: new Date() }) });

      expect(await codeOf(service.update(PERSONAL, 1, updateDto({ opening_balance: '5.00' })))).toBe(
        ErrorCodes.ACCOUNT_ARCHIVED,
      );
    });

    it('answers 409 for any investment field on an archived investment', async () => {
      const { service } = setupAccountService({ type: 'investment', account: buildAccount({ type: 'investment', openingBalance: 0n, archivedAt: new Date() }) });

      expect(await codeOf(service.update(PERSONAL, 1, updateDto({ investment: { yield_period: null } })))).toBe(
        ErrorCodes.ACCOUNT_ARCHIVED,
      );
    });

    it('keeps a zero opening balance across a currency change', async () => {
      const { service, accountSave } = setupAccountService({ type: 'investment' });

      await service.update(PERSONAL, 1, updateDto({ currency: 'JPY' }));

      expect(accountSave).toHaveBeenCalledWith(expect.objectContaining({ currency: 'JPY', openingBalance: 0n }));
    });
  });

  describe('responses', () => {
    it('lists investments with their investment object, loading details in one query', async () => {
      const { service, detailsFind } = setupAccountService({ type: 'investment' });

      const result = await service.list(PERSONAL, { type: 'investment' });

      expect(detailsFind).toHaveBeenCalledTimes(1);
      expect(result[0].investment).toEqual({
        kind: 'fixed_income',
        yield_rate: '1.1',
        yield_period: 'monthly',
        maturity_date: null,
        liquidity_days: null,
      });
    });

    it('never adds an investment object to a regular account', async () => {
      const { service, detailsFind } = setupAccountService({ type: 'investment', account: buildAccount() });

      expect(await service.find(PERSONAL, 1)).not.toHaveProperty('investment');
      expect(detailsFind).not.toHaveBeenCalled();
    });
  });
});
