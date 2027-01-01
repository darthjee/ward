import { BadRequestException, NotFoundException } from '@nestjs/common';
import { IsNull } from 'typeorm';
import { ErrorCodes } from '../../../../src/core/http/error-codes.js';
import { buildAccount, ORGANIZATION, PERSONAL } from '../../../support/bank/account.js';
import { codeOf, createDto, setupAccountService, updateDto } from '../../../support/bank/accounts/account-service-setup.js';
import { mysqlError } from '../../../support/bank/in-memory/in-memory-where.js';

describe('AccountService', () => {
  describe('list', () => {
    it('lists active regular accounts of the personal owner, by name, masked, with one balance query', async () => {
      const { service, accountRepository, balances } = setupAccountService();
      const accounts = [buildAccount({ id: 1 }), buildAccount({ id: 2, name: 'Itaú' })];
      accountRepository.find.mockResolvedValue(accounts);

      const result = await service.list(PERSONAL);

      expect(accountRepository.find).toHaveBeenCalledWith({
        where: { userId: 7, organizationId: IsNull(), type: 'regular', archivedAt: IsNull() },
        order: { name: 'ASC', id: 'ASC' },
      });
      expect(balances.currentBalances).toHaveBeenCalledTimes(1);
      expect(balances.currentBalances).toHaveBeenCalledWith(accounts);
      expect(result.map((account) => account.account_number)).toEqual(['•••• 45-6', '•••• 45-6']);
      expect(result[0].balance).toBe('1000.01');
    });

    it('includes archived accounts when asked, scoped to the organization', async () => {
      const { service, accountRepository } = setupAccountService();

      await service.list(ORGANIZATION, { archived: true });

      expect(accountRepository.find).toHaveBeenCalledWith({
        where: { userId: IsNull(), organizationId: 3, type: 'regular' },
        order: { name: 'ASC', id: 'ASC' },
      });
    });

    it('rejects a type without a handler', async () => {
      const { service } = setupAccountService();

      await expect(service.list(PERSONAL, { type: 'debt' })).rejects.toThrow(BadRequestException);
    });
  });

  describe('find (the detail)', () => {
    it('adds the reconciliation fields, from one lookup of each', async () => {
      const { service, reconciliation } = setupAccountService();
      reconciliation.openStatement.mockResolvedValue({ id: 6 } as never);

      const result = await service.find(PERSONAL, 1);

      expect(result).toMatchObject({ last_reconciliation: null, open_reconciliation_id: 6 });
      expect(reconciliation.latestFinished).toHaveBeenCalledTimes(1);
    });

    it('keeps them off the list', async () => {
      const { service, accountRepository, reconciliation } = setupAccountService();
      accountRepository.find.mockResolvedValue([buildAccount()]);

      const [listed] = await service.list(PERSONAL);

      expect(listed).not.toHaveProperty('last_reconciliation');
      expect(reconciliation.latestFinished).not.toHaveBeenCalled();
    });
  });

  describe('find', () => {
    it('scopes the lookup with ownerWhere and returns the full number and balance', async () => {
      const { service, accountRepository } = setupAccountService();

      const result = await service.find(ORGANIZATION, 1);

      expect(accountRepository.findOneBy).toHaveBeenCalledWith({ userId: IsNull(), organizationId: 3, id: 1 });
      expect(result).toMatchObject({ account_number: '12345-6', balance: '1000.01' });
      expect(result).not.toHaveProperty('user_id');
      expect(result).not.toHaveProperty('organization_id');
    });

    it('answers the uniform 404 when the account is not owned (wrong context or unknown)', async () => {
      const { service } = setupAccountService({ account: null });

      await expect(service.find(PERSONAL, 1)).rejects.toThrow(NotFoundException);
    });
  });

  describe('create', () => {
    it('defaults type and currency, sets the personal owner and today as opening date', async () => {
      const { service, accountRepository, transactionalSave } = setupAccountService();

      const result = await service.create(PERSONAL, createDto());

      expect(accountRepository.create).toHaveBeenCalledWith({
        userId: 7,
        organizationId: null,
        type: 'regular',
        name: 'Nubank',
        bankName: null,
        branch: null,
        accountNumber: null,
        currency: 'BRL',
        openingDate: new Date().toISOString().slice(0, 10),
        openingBalance: 0n,
        archivedAt: null,
        notes: null,
      });
      expect(transactionalSave).toHaveBeenCalledTimes(1);
      expect(result).toMatchObject({ id: 99, type: 'regular', currency: 'BRL', opening_balance: '0.00' });
    });

    it('sets the organization owner only from the context', async () => {
      const { service, accountRepository } = setupAccountService();

      await service.create(ORGANIZATION, createDto());

      expect(accountRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({ userId: null, organizationId: 3 }),
      );
    });

    it('parses the opening balance in the given currency', async () => {
      const { service, accountRepository } = setupAccountService();

      await service.create(PERSONAL, createDto({ currency: 'JPY', opening_balance: '500', opening_date: '2026-01-05' }));

      expect(accountRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({ currency: 'JPY', openingBalance: 500n, openingDate: '2026-01-05' }),
      );
    });

    it.each(['10.555', 'abc', '100000000000.01'])('rejects the opening balance %p with a 400', async (value) => {
      const { service } = setupAccountService();

      await expect(service.create(PERSONAL, createDto({ opening_balance: value }))).rejects.toThrow(BadRequestException);
    });

    it.each(['debt', 'savings', 'nope'])('rejects the type %p with a 400', async (type) => {
      const { service } = setupAccountService();

      await expect(service.create(PERSONAL, createDto({ type }))).rejects.toThrow(BadRequestException);
    });

    it('maps a duplicate name to 409', async () => {
      const { service, manager } = setupAccountService();
      manager.transaction.mockRejectedValue(mysqlError('ER_DUP_ENTRY'));

      expect(await codeOf(service.create(PERSONAL, createDto()))).toBe(ErrorCodes.ACCOUNT_NAME_TAKEN);
    });

    it('rethrows other errors', async () => {
      const { service, manager } = setupAccountService();
      manager.transaction.mockRejectedValue(new Error('boom'));

      await expect(service.create(PERSONAL, createDto())).rejects.toThrow('boom');
    });
  });

  describe('archive / unarchive', () => {
    it('archives an active account', async () => {
      const { service, accountRepository } = setupAccountService();

      const result = await service.archive(PERSONAL, 1);

      expect(accountRepository.save).toHaveBeenCalledWith(expect.objectContaining({ archivedAt: expect.any(Date) }));
      expect(result.archived_at).toBeInstanceOf(Date);
    });

    it('leaves an archived account as is', async () => {
      const archivedAt = new Date('2026-02-01T00:00:00Z');
      const { service, accountRepository } = setupAccountService({ account: buildAccount({ archivedAt }) });

      expect((await service.archive(PERSONAL, 1)).archived_at).toBe(archivedAt);
      expect(accountRepository.save).not.toHaveBeenCalled();
    });

    it('unarchives an archived account', async () => {
      const { service, accountRepository } = setupAccountService({ account: buildAccount({ archivedAt: new Date() }) });

      const result = await service.unarchive(PERSONAL, 1);

      expect(accountRepository.save).toHaveBeenCalledWith(expect.objectContaining({ archivedAt: null }));
      expect(result.archived_at).toBeNull();
    });

    it('leaves an active account as is', async () => {
      const { service, accountRepository } = setupAccountService();

      await service.unarchive(PERSONAL, 1);

      expect(accountRepository.save).not.toHaveBeenCalled();
    });

    it('maps an unarchive name clash to 409', async () => {
      const { service, accountRepository } = setupAccountService({ account: buildAccount({ archivedAt: new Date() }) });
      accountRepository.save.mockRejectedValue(mysqlError('ER_DUP_ENTRY'));

      expect(await codeOf(service.unarchive(PERSONAL, 1))).toBe(ErrorCodes.ACCOUNT_NAME_TAKEN);
    });

    it('answers 404 for another owner', async () => {
      const { service } = setupAccountService({ account: null });

      await expect(service.archive(PERSONAL, 1)).rejects.toThrow(NotFoundException);
      await expect(service.unarchive(PERSONAL, 1)).rejects.toThrow(NotFoundException);
    });
  });

  describe('account_number masking', () => {
    const MASKED = '•••• 45-6';

    it('returns the full number only on the detail', async () => {
      const { service } = setupAccountService();

      expect((await service.find(PERSONAL, 1)).account_number).toBe('12345-6');
    });

    it('masks the number on the create response', async () => {
      const { service } = setupAccountService();

      const result = await service.create(PERSONAL, createDto({ account_number: '12345-6' }));

      expect(result.account_number).toBe(MASKED);
    });

    it('masks the number on the update response', async () => {
      const { service } = setupAccountService();

      expect((await service.update(PERSONAL, 1, updateDto({ notes: 'n' }))).account_number).toBe(MASKED);
    });

    it('masks the number on the archive response', async () => {
      const { service } = setupAccountService();

      expect((await service.archive(PERSONAL, 1)).account_number).toBe(MASKED);
    });

    it('masks the number on the unarchive response', async () => {
      const { service } = setupAccountService({ account: buildAccount({ archivedAt: new Date() }) });

      expect((await service.unarchive(PERSONAL, 1)).account_number).toBe(MASKED);
    });
  });

  describe('delete', () => {
    it('deletes an account without transactions', async () => {
      const { service, accountRepository } = setupAccountService();

      await service.delete(PERSONAL, 1);

      expect(accountRepository.delete).toHaveBeenCalledWith({ id: 1 });
    });

    it.each(['ER_LOCK_DEADLOCK', 'ER_LOCK_WAIT_TIMEOUT'])('answers 409 CONCURRENT_UPDATE on %s', async (code) => {
      const { service, accountRepository } = setupAccountService();
      accountRepository.delete.mockRejectedValueOnce(mysqlError(code));

      await expect(service.delete(PERSONAL, 1)).rejects.toMatchObject({ response: { code: 'CONCURRENT_UPDATE' } });
    });

    it('answers 409 pointing to archive when the account has transactions', async () => {
      const { service, balances, accountRepository } = setupAccountService();
      balances.hasTransactions.mockResolvedValue(true);

      const promise = service.delete(PERSONAL, 1);

      await expect(promise).rejects.toThrow(/archive/);
      expect(await codeOf(service.delete(PERSONAL, 1))).toBe(ErrorCodes.ACCOUNT_HAS_TRANSACTIONS);
      expect(accountRepository.delete).not.toHaveBeenCalled();
    });

    it('maps the FK refusal (race) to the same 409', async () => {
      const { service, accountRepository } = setupAccountService();
      accountRepository.delete.mockRejectedValue(mysqlError('ER_ROW_IS_REFERENCED_2'));

      expect(await codeOf(service.delete(PERSONAL, 1))).toBe(ErrorCodes.ACCOUNT_HAS_TRANSACTIONS);
    });

    it('rethrows other errors', async () => {
      const { service, accountRepository } = setupAccountService();
      accountRepository.delete.mockRejectedValue(new Error('boom'));

      await expect(service.delete(PERSONAL, 1)).rejects.toThrow('boom');
    });

    it('answers 404 for another owner', async () => {
      const { service } = setupAccountService({ account: null });

      await expect(service.delete(PERSONAL, 1)).rejects.toThrow(NotFoundException);
    });
  });
});
