import { BadRequestException, NotFoundException } from '@nestjs/common';
import { ErrorCodes } from '../../../../src/core/http/error-codes.js';
import { ReconciliationQuery } from '../../../support/bank/in-memory/in-memory-reconciliation.query.js';
import type { ReconciliationServices } from '../../../support/bank/reconciliations/build-reconciliation-services.js';
import { expectConflict, setupReconciliationService, ticks } from '../../../support/bank/reconciliations/reconciliation-service.helpers.js';

// `ReconciliationService#ticks`.

describe('ReconciliationService', () => {
  let s: ReconciliationServices;
  let accountId: number;

  beforeEach(async () => {
    ({ s, accountId } = await setupReconciliationService());
  });

  describe('tick', () => {
    it('ticks and unticks in one batch, de-duplicated, and recomputes the difference', async () => {
      const open = await s.seedStatement(accountId, '2026-02-28', 103_000n);
      const a = await s.seedTransaction(accountId, '2026-01-10', 2_000n);
      const b = await s.seedTransaction(accountId, '2026-01-11', 1_000n);
      const ticked = await s.seedTransaction(accountId, '2026-01-12', 500n, open.id);

      const view = await s.service.tick(s.owner, accountId, open.id, ticks([a.id, b.id, a.id], [ticked.id]));

      expect(view).toMatchObject({ ticked_sum: '30.00', transaction_count: 2, difference: '0.00' });
      expect(s.lockOrder).toEqual(['Account', 'Reconciliation', 'Transaction']);
      expect(ReconciliationQuery.lockCalls).toEqual([[a.id, b.id, ticked.id].sort((x, y) => x - y)]);
    });

    it('treats re-ticking a ticked row and unticking an unticked or cleared row as no-ops', async () => {
      const finished = await s.seedStatement(accountId, '2026-01-31', 0n, true);
      const open = await s.seedStatement(accountId, '2026-02-28', 0n);
      const already = await s.seedTransaction(accountId, '2026-02-01', 100n, open.id);
      const free = await s.seedTransaction(accountId, '2026-02-02', 200n);
      const cleared = await s.seedTransaction(accountId, '2026-01-20', 300n, finished.id);

      const view = await s.service.tick(s.owner, accountId, open.id, ticks([already.id], [free.id, cleared.id]));

      expect(view).toMatchObject({ ticked_sum: '1.00', transaction_count: 1 });
      expect(s.repos.transactions.rows.find((r) => r.id === cleared.id)!.reconciliationId).toBe(finished.id);
    });

    it.each([
      ['dated after the statement date', '2026-03-01', null],
      ['dated before the opening date', '2025-12-31', null],
    ])('rejects a row %s with TRANSACTION_NOT_ELIGIBLE and applies none of the batch', async (_label, date) => {
      const open = await s.seedStatement(accountId, '2026-02-28', 0n);
      const fine = await s.seedTransaction(accountId, '2026-02-01', 100n);
      const bad = await s.seedTransaction(accountId, date, 100n);

      await expectConflict(s.service.tick(s.owner, accountId, open.id, ticks([fine.id, bad.id])), ErrorCodes.TRANSACTION_NOT_ELIGIBLE);
      expect(s.repos.transactions.rows.every((row) => row.reconciliationId === null)).toBe(true);
    });

    it('rejects a row cleared by another statement', async () => {
      const finished = await s.seedStatement(accountId, '2026-01-31', 0n, true);
      const open = await s.seedStatement(accountId, '2026-02-28', 0n);
      const cleared = await s.seedTransaction(accountId, '2026-01-20', 300n, finished.id);

      await expectConflict(s.service.tick(s.owner, accountId, open.id, ticks([cleared.id])), ErrorCodes.TRANSACTION_NOT_ELIGIBLE);
    });

    it('answers 404 for the whole batch when an id is not on the account, in either array', async () => {
      const open = await s.seedStatement(accountId, '2026-02-28', 0n);
      const other = (await s.seedAccount({ name: 'Other' })).id;
      const mine = await s.seedTransaction(accountId, '2026-02-01', 100n);
      const foreign = await s.seedTransaction(other, '2026-02-01', 100n);

      await expect(s.service.tick(s.owner, accountId, open.id, ticks([mine.id, foreign.id]))).rejects.toBeInstanceOf(NotFoundException);
      await expect(s.service.tick(s.owner, accountId, open.id, ticks([mine.id], [999_999]))).rejects.toBeInstanceOf(NotFoundException);
      expect(s.repos.transactions.rows.every((row) => row.reconciliationId === null)).toBe(true);
    });

    it('answers RECONCILIATION_FINISHED before TRANSACTION_NOT_ELIGIBLE, and ACCOUNT_ARCHIVED before both', async () => {
      const finished = await s.seedStatement(accountId, '2026-01-31', 0n, true);
      const late = await s.seedTransaction(accountId, '2026-03-01', 1n);
      const archived = (await s.seedAccount({ archivedAt: new Date() })).id;
      const archivedStatement = await s.seedStatement(archived, '2026-01-31', 0n, true);
      const archivedRow = await s.seedTransaction(archived, '2026-03-01', 1n);

      await expectConflict(s.service.tick(s.owner, accountId, finished.id, ticks([late.id])), ErrorCodes.RECONCILIATION_FINISHED);
      await expectConflict(s.service.tick(s.owner, archived, archivedStatement.id, ticks([archivedRow.id])), ErrorCodes.ACCOUNT_ARCHIVED);
    });

    it('rejects an empty or overlapping body before any database access', async () => {
      const open = await s.seedStatement(accountId, '2026-02-28', 0n);

      await expect(s.service.tick(s.owner, 999, open.id, ticks([], []))).rejects.toBeInstanceOf(BadRequestException);
      await expect(s.service.tick(s.owner, 999, 999, ticks([1], [1]))).rejects.toBeInstanceOf(BadRequestException);
      expect(s.lockOrder).toEqual([]);
    });
  });

});
