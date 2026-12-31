import { NotFoundException } from '@nestjs/common';
import { buildAccount, PERSONAL } from '../../../support/bank/account.js';
import { buildTransaction, row, setupTransactionService } from '../../../support/bank/transactions/transaction-service-setup.js';

describe('TransactionService', () => {
  describe('ledger', () => {
    it('returns an empty ledger with only the opening row on page 1', async () => {
      const { service, ledgerQuery } = setupTransactionService();

      const result = await service.ledger(PERSONAL, 1, 1);

      expect(ledgerQuery.page).toHaveBeenCalledWith(PERSONAL, expect.objectContaining({ id: 1 }), 1, 50, {});
      expect(ledgerQuery.count).toHaveBeenCalledWith(1, {});
      expect(result).toEqual({
        transactions: [],
        opening: { date: '2026-01-01', amount: '1000.00', balance: '1000.00' },
        pagination: { page: 1, per_page: 50, total_pages: 1, total_count: 0 },
        last_reconciled_date: null,
      });
    });

    it('passes the last reconciled date of the account through', async () => {
      const { service, ledgerQuery } = setupTransactionService();
      ledgerQuery.lastReconciledDate.mockResolvedValue('2026-01-31');

      const result = await service.ledger(PERSONAL, 1, 1);

      expect(ledgerQuery.lastReconciledDate).toHaveBeenCalledWith(1);
      expect(result.last_reconciled_date).toBe('2026-01-31');
    });

    it('omits the opening row before the last page', async () => {
      const { service, ledgerQuery } = setupTransactionService();
      ledgerQuery.count.mockResolvedValue(120);
      ledgerQuery.page.mockResolvedValue([row(120, 5000n)]);

      const result = await service.ledger(PERSONAL, 1, 2);

      expect(ledgerQuery.page).toHaveBeenCalledWith(PERSONAL, expect.anything(), 2, 50, {});
      expect(ledgerQuery.openingEffective).not.toHaveBeenCalled();
      expect(result.opening).toBeNull();
      expect(result.transactions).toEqual([
        { id: 120, date: '2026-01-10', amount: '-1.00', description: 't120', notes: null, counterparty: null, category_id: null, payment_generated: false, reconciliation: null, transfer: null, balance: '50.00' },
      ]);
      expect(result.pagination).toEqual({ page: 2, per_page: 50, total_pages: 3, total_count: 120 });
    });

    it('adds the opening row on the last page', async () => {
      const { service, ledgerQuery } = setupTransactionService();
      ledgerQuery.count.mockResolvedValue(120);
      ledgerQuery.openingEffective.mockResolvedValue(-5n);

      const result = await service.ledger(PERSONAL, 1, 3);

      expect(result.opening).toEqual({ date: '2026-01-01', amount: '-0.05', balance: '-0.05' });
    });

    it('answers an empty page past the last one, with the same metadata', async () => {
      const { service, ledgerQuery } = setupTransactionService();
      ledgerQuery.count.mockResolvedValue(10);

      const result = await service.ledger(PERSONAL, 1, 4);

      expect(ledgerQuery.page).not.toHaveBeenCalled();
      expect(result).toEqual({
        transactions: [],
        opening: null,
        pagination: { page: 4, per_page: 50, total_pages: 1, total_count: 10 },
        last_reconciled_date: null,
      });
    });

    it('resolves the counterparts of the page in one batched lookup', async () => {
      const { service, ledgerQuery, accountRepository, legRepository, counterpartQuery } = setupTransactionService();
      accountRepository.rows.push(buildAccount({ id: 7, name: 'Savings' }));
      legRepository.rows.push(buildTransaction({ id: 2, accountId: 7, transferId: 4 }));
      const rows = [{ ...row(1, 1n), transferId: 4 }, row(3, 2n)];
      ledgerQuery.count.mockResolvedValue(2);
      ledgerQuery.page.mockResolvedValue(rows);

      const result = await service.ledger(PERSONAL, 1, 1);

      expect(counterpartQuery.counterparts).toHaveBeenCalledTimes(1);
      expect(counterpartQuery.counterparts).toHaveBeenCalledWith(PERSONAL, rows);
      expect(result.transactions[0].transfer).toMatchObject({ id: 4, counterpart: { transaction_id: 2, account_name: 'Savings' } });
      expect(result.transactions[1].transfer).toBeNull();
    });

    it('passes the filter to the count and the page, keeping the opening row account-wide', async () => {
      const { service, ledgerQuery } = setupTransactionService();
      const filter = { dateFrom: '2026-01-01', q: 'rent' };
      ledgerQuery.count.mockResolvedValue(51);

      const result = await service.ledger(PERSONAL, 1, 2, filter);

      expect(ledgerQuery.count).toHaveBeenCalledWith(1, filter);
      expect(ledgerQuery.page).toHaveBeenCalledWith(PERSONAL, expect.anything(), 2, 50, filter);
      expect(ledgerQuery.openingEffective).toHaveBeenCalledWith(expect.objectContaining({ id: 1 }));
      expect(result.opening).not.toBeNull();
      expect(result.pagination).toEqual({ page: 2, per_page: 50, total_pages: 2, total_count: 51 });
    });

    it('answers 404 for an account that is not owned', async () => {
      const { service } = setupTransactionService({ account: null });

      await expect(service.ledger(PERSONAL, 1, 1, { q: 'x' })).rejects.toThrow(NotFoundException);
    });

    it('works on an archived account (read-only, still reachable)', async () => {
      const { service } = setupTransactionService({ account: buildAccount({ archivedAt: new Date() }) });

      await expect(service.ledger(PERSONAL, 1, 1)).resolves.toMatchObject({ transactions: [] });
    });
  });
});
