import { BadRequestException, NotFoundException } from '@nestjs/common';
import { IsNull } from 'typeorm';
import { ErrorCodes } from '../../../../src/core/http/error-codes.js';
import { buildAccount, PERSONAL } from '../../../support/bank/account.js';
import { codeOf, setupAccountService, updateDto } from '../../../support/bank/accounts/account-service-setup.js';
import { mysqlError } from '../../../support/bank/in-memory/in-memory-where.js';

describe('AccountService', () => {
  describe('update', () => {
    it('edits the fields and the opening anchor', async () => {
      const { service, transactionalSave } = setupAccountService();

      await service.update(PERSONAL, 1, updateDto({
        name: 'Renamed', bank_name: null, opening_date: '2025-12-01', opening_balance: '-5.5', notes: 'n',
      }));

      expect(transactionalSave).toHaveBeenCalledWith(expect.objectContaining({
        name: 'Renamed', bankName: null, branch: '0001', openingDate: '2025-12-01', openingBalance: -550n, notes: 'n',
      }));
    });

    it('answers 404 for an account of another owner', async () => {
      const { service } = setupAccountService({ account: null });

      await expect(service.update(PERSONAL, 1, updateDto({ name: 'x' }))).rejects.toThrow(NotFoundException);
    });

    it('accepts a rename on an archived account', async () => {
      const { service, transactionalSave } = setupAccountService({ account: buildAccount({ archivedAt: new Date() }) });

      await service.update(PERSONAL, 1, updateDto({ name: 'Old', notes: undefined }));

      expect(transactionalSave).toHaveBeenCalledWith(expect.objectContaining({ name: 'Old' }));
    });

    it('answers 409 for any other field on an archived account', async () => {
      const { service } = setupAccountService({ account: buildAccount({ archivedAt: new Date() }) });

      expect(await codeOf(service.update(PERSONAL, 1, updateDto({ name: 'Old', notes: 'x' })))).toBe(
        ErrorCodes.ACCOUNT_ARCHIVED,
      );
    });

    it('locks the currency once the account has transactions', async () => {
      const { service, balances } = setupAccountService();
      balances.hasTransactions.mockResolvedValue(true);

      expect(await codeOf(service.update(PERSONAL, 1, updateDto({ currency: 'USD' })))).toBe(ErrorCodes.CURRENCY_LOCKED);
    });

    it('accepts the same currency even with transactions', async () => {
      const { service, balances } = setupAccountService();
      balances.hasTransactions.mockResolvedValue(true);

      await expect(service.update(PERSONAL, 1, updateDto({ currency: 'BRL' }))).resolves.toMatchObject({ currency: 'BRL' });
    });

    it('changes the currency before any transaction, keeping the opening value', async () => {
      const { service, transactionalSave } = setupAccountService();

      await service.update(PERSONAL, 1, updateDto({ currency: 'JPY' }));

      expect(transactionalSave).toHaveBeenCalledWith(expect.objectContaining({ currency: 'JPY', openingBalance: 1000n }));
    });

    it('parses a new opening balance in the new currency', async () => {
      const { service, transactionalSave } = setupAccountService();

      await service.update(PERSONAL, 1, updateDto({ currency: 'BHD', opening_balance: '1.234' }));

      expect(transactionalSave).toHaveBeenCalledWith(expect.objectContaining({ currency: 'BHD', openingBalance: 1234n }));
    });

    it('rejects a currency change that cannot represent the opening balance', async () => {
      const { service } = setupAccountService({ account: buildAccount({ openingBalance: 12345n }) });

      await expect(service.update(PERSONAL, 1, updateDto({ currency: 'JPY' }))).rejects.toThrow(BadRequestException);
    });

    it('takes the account row lock first, inside the write transaction, scoped to the owner', async () => {
      const { service, manager, accountLocks } = setupAccountService();

      await service.update(PERSONAL, 1, updateDto({ name: 'Locked' }));

      expect(manager.transaction).toHaveBeenCalledTimes(1);
      expect(accountLocks).toEqual([{ where: { userId: 7, organizationId: IsNull(), id: 1 }, lock: { mode: 'pessimistic_write' } }]);
    });

    it('answers 404 when the locked re-read finds no account', async () => {
      const { service } = setupAccountService({ account: null });

      await expect(service.update(PERSONAL, 1, updateDto({ name: 'x' }))).rejects.toThrow(NotFoundException);
    });

    it('maps a deadlock to CONCURRENT_UPDATE', async () => {
      const { service, manager } = setupAccountService();
      manager.transaction.mockRejectedValue(mysqlError('ER_LOCK_DEADLOCK'));

      expect(await codeOf(service.update(PERSONAL, 1, updateDto({ name: 'x' })))).toBe(ErrorCodes.CONCURRENT_UPDATE);
    });

    it('looks for a statement inside the transaction only when the body touches the anchor or the currency', async () => {
      const { service, reconciliation, lockedManager } = setupAccountService();

      await service.update(PERSONAL, 1, updateDto({ name: 'x' }));
      expect(reconciliation.hasAny).not.toHaveBeenCalled();

      await service.update(PERSONAL, 1, updateDto({ opening_date: '2026-01-02' }));
      expect(reconciliation.hasAny).toHaveBeenCalledWith(1, lockedManager);
    });

    it.each([
      ['opening_date', { opening_date: '2026-01-02' }],
      ['opening_balance', { opening_balance: '1000.01' }],
    ])('answers ACCOUNT_RECONCILED when a statement exists and %s changes, saving nothing', async (_label, fields) => {
      const { service, reconciliation, transactionalSave } = setupAccountService();
      reconciliation.hasAny.mockResolvedValue(true);

      expect(await codeOf(service.update(PERSONAL, 1, updateDto(fields)))).toBe(ErrorCodes.ACCOUNT_RECONCILED);
      expect(transactionalSave).not.toHaveBeenCalled();
    });

    it('accepts unchanged anchor values and a rename when a statement exists', async () => {
      const { service, reconciliation, transactionalSave } = setupAccountService();
      reconciliation.hasAny.mockResolvedValue(true);

      await service.update(PERSONAL, 1, updateDto({ opening_date: '2026-01-01', opening_balance: '1000', name: 'Renamed' }));

      expect(transactionalSave).toHaveBeenCalledWith(expect.objectContaining({ name: 'Renamed', openingBalance: 100000n }));
    });

    it('answers CURRENCY_LOCKED, before ACCOUNT_RECONCILED, when a statement exists', async () => {
      const { service, reconciliation } = setupAccountService();
      reconciliation.hasAny.mockResolvedValue(true);

      expect(await codeOf(service.update(PERSONAL, 1, updateDto({ currency: 'USD', opening_date: '2026-01-02' }))))
        .toBe(ErrorCodes.CURRENCY_LOCKED);
    });

    it('answers ACCOUNT_ARCHIVED before any statement lookup', async () => {
      const { service, reconciliation } = setupAccountService({ account: buildAccount({ archivedAt: new Date() }) });

      expect(await codeOf(service.update(PERSONAL, 1, updateDto({ opening_date: '2026-01-02' })))).toBe(ErrorCodes.ACCOUNT_ARCHIVED);
      expect(reconciliation.hasAny).not.toHaveBeenCalled();
    });

    it('maps a rename clash to 409', async () => {
      const { service, manager } = setupAccountService();
      manager.transaction.mockRejectedValue(mysqlError('ER_DUP_ENTRY'));

      expect(await codeOf(service.update(PERSONAL, 1, updateDto({ name: 'Taken' })))).toBe(ErrorCodes.ACCOUNT_NAME_TAKEN);
    });
  });
});
