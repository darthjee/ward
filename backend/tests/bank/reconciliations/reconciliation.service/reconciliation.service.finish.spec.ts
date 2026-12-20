import { QueryFailedError } from 'typeorm';
import { ErrorCodes } from '../../../../src/core/http/error-codes.js';
import type { ReconciliationServices } from '../../../support/bank/reconciliations/build-reconciliation-services.js';
import { expectConflict, setupReconciliationService } from '../../../support/bank/reconciliations/reconciliation-service.helpers.js';

// `ReconciliationService#finish` and `#undo`.

describe('ReconciliationService', () => {
  let s: ReconciliationServices;
  let accountId: number;

  beforeEach(async () => {
    ({ s, accountId } = await setupReconciliationService());
  });

  describe('finish and undo', () => {
    it('finishes at difference zero, then undoes keeping the ticks', async () => {
      const open = await s.seedStatement(accountId, '2026-02-28', 102_500n);
      await s.seedTransaction(accountId, '2026-01-10', 2_500n, open.id);

      const finished = await s.service.finish(s.owner, accountId, open.id);

      expect(finished).toMatchObject({ status: 'finished', difference: '0.00', ticked_sum: '25.00', cleared_balance: '1000.00', transaction_count: 1 });
      expect(finished.reconciled_at).toBeInstanceOf(Date);
      expect(s.lockOrder).toEqual(['Account', 'Reconciliation', 'Transaction']);

      const reopened = await s.service.undo(s.owner, accountId, open.id);

      expect(reopened).toMatchObject({ status: 'open', reconciled_at: null, ticked_sum: '25.00', cleared_balance: '1000.00', difference: '0.00' });
    });

    it('locks the ticked rows of the statement (account-scoped) before the balance check and the finish update', async () => {
      const open = await s.seedStatement(accountId, '2026-02-28', 102_500n);
      const other = await s.seedAccount({ name: 'Sibling' });
      const otherOpen = await s.seedStatement(other.id, '2026-02-28', 0n);
      await s.seedTransaction(accountId, '2026-01-10', 2_500n, open.id);
      await s.seedTransaction(other.id, '2026-01-10', 1n, otherOpen.id);
      const calls: string[] = [];
      const lockTicked = jest.spyOn(s.query, 'lockTicked').mockImplementation(async () => {
        calls.push('lockTicked');
        return [];
      });
      jest.spyOn(s.query, 'markFinished').mockImplementation(async () => {
        calls.push('markFinished');
        return true;
      });

      await s.service.finish(s.owner, accountId, open.id);

      expect(lockTicked).toHaveBeenCalledWith(expect.anything(), accountId, open.id);
      expect(calls).toEqual(['lockTicked', 'markFinished']);
    });

    it('does not finish when the locked-rows read hits a deadlock or a lock wait timeout', async () => {
      const open = await s.seedStatement(accountId, '2026-02-28', 0n);
      const timeout = new QueryFailedError('q', [], Object.assign(new Error('timeout'), { code: 'ER_LOCK_WAIT_TIMEOUT' }));
      jest.spyOn(s.query, 'lockTicked').mockRejectedValueOnce(timeout);

      await expectConflict(s.service.finish(s.owner, accountId, open.id), ErrorCodes.CONCURRENT_UPDATE);
      expect(s.repos.reconciliations.rows.find((row) => row.id === open.id)?.reconciledAt).toBeNull();
    });

    it('finishes a zero-row statement at the opening balance', async () => {
      const open = await s.seedStatement(accountId, '2026-02-28', 100_000n);

      await expect(s.service.finish(s.owner, accountId, open.id)).resolves.toMatchObject({ status: 'finished', transaction_count: 0 });
    });

    it('refuses to finish at a non-zero difference, and a second finish', async () => {
      const open = await s.seedStatement(accountId, '2026-02-28', 100_001n);
      const balanced = await s.seedStatement(await s.seedAccount({ name: 'B' }).then((a) => a.id), '2026-02-28', 100_000n);

      await expectConflict(s.service.finish(s.owner, accountId, open.id), ErrorCodes.RECONCILIATION_UNBALANCED);
      await s.service.finish(s.owner, balanced.accountId, balanced.id);
      await expectConflict(s.service.finish(s.owner, balanced.accountId, balanced.id), ErrorCodes.RECONCILIATION_FINISHED);
    });

    it('keeps full precision near the 10^13 bound', async () => {
      const big = (await s.seedAccount({ name: 'Big', openingBalance: 10n ** 13n - 1n })).id;
      const open = await s.seedStatement(big, '2026-02-28', 10n ** 13n);

      await expectConflict(s.service.finish(s.owner, big, open.id), ErrorCodes.RECONCILIATION_UNBALANCED);
      await s.seedTransaction(big, '2026-01-10', 1n, open.id);
      await expect(s.service.finish(s.owner, big, open.id)).resolves.toMatchObject({ status: 'finished', difference: '0.00' });
    });

    it('answers the undo errors in order: ACCOUNT_ARCHIVED, NOT_FINISHED, OPEN, NOT_LATEST', async () => {
      const first = await s.seedStatement(accountId, '2026-01-31', 100_000n, true);
      const second = await s.seedStatement(accountId, '2026-02-28', 100_000n, true);
      const open = await s.seedStatement(accountId, '2026-03-31', 100_000n);

      await expectConflict(s.service.undo(s.owner, accountId, open.id), ErrorCodes.RECONCILIATION_NOT_FINISHED);
      await expectConflict(s.service.undo(s.owner, accountId, second.id), ErrorCodes.RECONCILIATION_OPEN);
      await s.service.cancel(s.owner, accountId, open.id);
      await expectConflict(s.service.undo(s.owner, accountId, first.id), ErrorCodes.RECONCILIATION_NOT_LATEST);
      await expect(s.service.undo(s.owner, accountId, second.id)).resolves.toMatchObject({ status: 'open' });
    });

    it('answers ACCOUNT_ARCHIVED for undo before the state errors', async () => {
      const archived = (await s.seedAccount({ archivedAt: new Date() })).id;
      const finished = await s.seedStatement(archived, '2026-01-31', 0n, true);

      await expectConflict(s.service.undo(s.owner, archived, finished.id), ErrorCodes.ACCOUNT_ARCHIVED);
      await expectConflict(s.service.finish(s.owner, archived, finished.id), ErrorCodes.ACCOUNT_ARCHIVED);
    });

    it('maps a unique open_key violation on undo (a concurrent start) to RECONCILIATION_OPEN', async () => {
      const finished = await s.seedStatement(accountId, '2026-01-31', 100_000n, true);
      const duplicate = new QueryFailedError('q', [], Object.assign(new Error('dup'), { code: 'ER_DUP_ENTRY' }));
      jest.spyOn(s.query, 'reopen').mockRejectedValueOnce(duplicate);

      await expectConflict(s.service.undo(s.owner, accountId, finished.id), ErrorCodes.RECONCILIATION_OPEN);
    });

    it('maps a deadlock on finish to CONCURRENT_UPDATE', async () => {
      const open = await s.seedStatement(accountId, '2026-02-28', 100_000n);
      const deadlock = new QueryFailedError('q', [], Object.assign(new Error('deadlock'), { code: 'ER_LOCK_DEADLOCK' }));
      jest.spyOn(s.query, 'markFinished').mockRejectedValueOnce(deadlock);

      await expectConflict(s.service.finish(s.owner, accountId, open.id), ErrorCodes.CONCURRENT_UPDATE);
    });
  });

});
