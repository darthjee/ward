import { BadRequestException, NotFoundException } from '@nestjs/common';
import { QueryFailedError } from 'typeorm';
import { ErrorCodes } from '../../../../src/core/http/error-codes.js';
import { ReconciliationQuery } from '../../../support/bank/in-memory/in-memory-reconciliation.query.js';
import type { ReconciliationServices } from '../../../support/bank/reconciliations/build-reconciliation-services.js';
import { expectConflict, failureOf, setupReconciliationService } from '../../../support/bank/reconciliations/reconciliation-service.helpers.js';

// `ReconciliationService`: start, edit, cancel, list and get. Ticks live in
// `reconciliation.service.tick.spec.ts`, finish and undo in `reconciliation.service.finish.spec.ts`.

describe('ReconciliationService', () => {
  let s: ReconciliationServices;
  let accountId: number;

  beforeEach(async () => {
    ({ s, accountId } = await setupReconciliationService());
  });

  describe('start', () => {
    it('opens a statement showing the live values', async () => {
      await s.seedTransaction(accountId, '2026-01-10', 5_000n);

      const view = await s.service.start(s.owner, accountId, { statement_date: '2026-02-28', statement_balance: '1000.00' });

      expect(view).toMatchObject({
        status: 'open',
        statement_date: '2026-02-28',
        statement_balance: '1000.00',
        reconciled_at: null,
        cleared_balance: '1000.00',
        ticked_sum: '0.00',
        difference: '0.00',
        transaction_count: 0,
      });
    });

    it('accepts a date equal to the opening date and a negative or zero balance', async () => {
      await expect(s.service.start(s.owner, accountId, { statement_date: '2026-01-01', statement_balance: '-12.30' })).resolves
        .toMatchObject({ statement_balance: '-12.30', difference: '-1012.30' });
    });

    it('locks the account row (and no other) before checking', async () => {
      const start = await s.service.start(s.owner, accountId, { statement_date: '2026-02-28', statement_balance: '1.00' });

      expect(start.id).toBeGreaterThan(0);
      expect(s.lockOrder).toEqual(['Account']);
    });

    it.each([
      ['a balance with too many decimals', { statement_date: '2026-02-28', statement_balance: '1.234' }],
      ['a balance beyond the bound', { statement_date: '2026-02-28', statement_balance: '100000000000.01' }],
      ['a malformed balance', { statement_date: '2026-02-28', statement_balance: 'abc' }],
      ['a date before the opening date', { statement_date: '2025-12-31', statement_balance: '1.00' }],
    ])('rejects %s with a 400 that echoes no value', async (_label, dto) => {
      const error = await failureOf(s.service.start(s.owner, accountId, dto));

      expect(error).toBeInstanceOf(BadRequestException);
      expect(JSON.stringify((error as BadRequestException).getResponse())).not.toMatch(/2025|2026|1\.234|100000000000/);
    });

    it('answers 404 for an unknown account', async () => {
      await expect(s.service.start(s.owner, 999, { statement_date: '2026-02-28', statement_balance: '1.00' })).rejects
        .toBeInstanceOf(NotFoundException);
    });

    it('checks the 400, then ACCOUNT_ARCHIVED, then RECONCILIATION_OPEN, then RECONCILIATION_OUT_OF_ORDER', async () => {
      const archived = (await s.seedAccount({ archivedAt: new Date() })).id;
      await s.seedStatement(accountId, '2026-01-31', 100_000n, true);
      await s.seedStatement(accountId, '2026-03-31', 100_000n);
      const late = { statement_date: '2026-01-31', statement_balance: '1.00' };

      await expect(s.service.start(s.owner, archived, { ...late, statement_date: '2025-01-01' })).rejects.toBeInstanceOf(BadRequestException);
      await expectConflict(s.service.start(s.owner, archived, late), ErrorCodes.ACCOUNT_ARCHIVED);
      await expectConflict(s.service.start(s.owner, accountId, late), ErrorCodes.RECONCILIATION_OPEN);
      await s.service.cancel(s.owner, accountId, (await s.repos.reconciliations.findOneBy({ reconciledAt: null }))!.id);
      await expectConflict(s.service.start(s.owner, accountId, late), ErrorCodes.RECONCILIATION_OUT_OF_ORDER);
      await expect(s.service.start(s.owner, accountId, { ...late, statement_date: '2026-02-01' })).resolves.toMatchObject({ status: 'open' });
    });

    it('maps a unique open_key violation (a concurrent start) to RECONCILIATION_OPEN', async () => {
      const duplicate = new QueryFailedError('q', [], Object.assign(new Error('dup'), { code: 'ER_DUP_ENTRY' }));
      jest.spyOn(s.repos.reconciliations, 'save').mockRejectedValueOnce(duplicate);

      await expectConflict(s.service.start(s.owner, accountId, { statement_date: '2026-02-28', statement_balance: '1.00' }), ErrorCodes.RECONCILIATION_OPEN);
    });

    it('maps a deadlock to CONCURRENT_UPDATE', async () => {
      const deadlock = new QueryFailedError('q', [], Object.assign(new Error('deadlock'), { code: 'ER_LOCK_DEADLOCK' }));
      jest.spyOn(s.manager, 'transaction').mockRejectedValueOnce(deadlock);

      await expectConflict(s.service.start(s.owner, accountId, { statement_date: '2026-02-28', statement_balance: '1.00' }), ErrorCodes.CONCURRENT_UPDATE);
    });
  });

  describe('edit', () => {
    it('edits the balance without a chronology check and the date against finished statements only', async () => {
      await s.seedStatement(accountId, '2026-01-31', 100_000n, true);
      const open = await s.seedStatement(accountId, '2026-02-28', 100_000n);

      await expect(s.service.edit(s.owner, accountId, open.id, { statement_balance: '5.00' })).resolves.toMatchObject({ statement_balance: '5.00' });
      await expect(s.service.edit(s.owner, accountId, open.id, { statement_date: '2026-03-15' })).resolves.toMatchObject({ statement_date: '2026-03-15' });
      await expectConflict(s.service.edit(s.owner, accountId, open.id, { statement_date: '2026-01-31' }), ErrorCodes.RECONCILIATION_OUT_OF_ORDER);
      await expect(s.service.edit(s.owner, accountId, open.id, { statement_date: '2026-03-15', statement_balance: '6.00' })).resolves.toMatchObject({ statement_balance: '6.00' });
    });

    it('unticks the rows that fall after a date moved earlier, keeping the boundary', async () => {
      const open = await s.seedStatement(accountId, '2026-02-28', 100_000n);
      const keep = await s.seedTransaction(accountId, '2026-02-10', 1n, open.id);
      const boundary = await s.seedTransaction(accountId, '2026-02-15', 2n, open.id);
      const drop = await s.seedTransaction(accountId, '2026-02-16', 3n, open.id);

      const view = await s.service.edit(s.owner, accountId, open.id, { statement_date: '2026-02-15' });

      expect(view).toMatchObject({ ticked_sum: '0.03', transaction_count: 2 });
      expect([keep, boundary, drop].map((row) => s.repos.transactions.rows.find((r) => r.id === row.id)!.reconciliationId))
        .toEqual([open.id, open.id, null]);
    });

    it('checks 400, then ACCOUNT_ARCHIVED, then RECONCILIATION_FINISHED, with a uniform 404 first', async () => {
      const finished = await s.seedStatement(accountId, '2026-01-31', 100_000n, true);
      const archived = (await s.seedAccount({ archivedAt: new Date() })).id;
      const archivedStatement = await s.seedStatement(archived, '2026-01-31', 0n, true);

      await expect(s.service.edit(s.owner, accountId, 999, { statement_balance: '1.00' })).rejects.toBeInstanceOf(NotFoundException);
      await expect(s.service.edit(s.owner, accountId, archivedStatement.id, { statement_balance: '1.00' })).rejects.toBeInstanceOf(NotFoundException);
      await expect(s.service.edit(s.owner, accountId, finished.id, { statement_balance: '1.234' })).rejects.toBeInstanceOf(BadRequestException);
      await expectConflict(s.service.edit(s.owner, archived, archivedStatement.id, { statement_balance: '1.00' }), ErrorCodes.ACCOUNT_ARCHIVED);
      await expectConflict(s.service.edit(s.owner, accountId, finished.id, { statement_balance: '1.00' }), ErrorCodes.RECONCILIATION_FINISHED);
    });
  });

  describe('cancel', () => {
    it('deletes the statement and drops its ticks', async () => {
      const open = await s.seedStatement(accountId, '2026-02-28', 0n);
      const row = await s.seedTransaction(accountId, '2026-02-10', 1n, open.id);

      await expect(s.service.cancel(s.owner, accountId, open.id)).resolves.toBeUndefined();

      expect(s.repos.reconciliations.rows).toHaveLength(0);
      expect(s.repos.transactions.rows.find((r) => r.id === row.id)!.reconciliationId).toBeNull();
    });

    it('answers FINISHED for a finished statement, ACCOUNT_ARCHIVED first on an archived account', async () => {
      const finished = await s.seedStatement(accountId, '2026-01-31', 0n, true);
      const archived = (await s.seedAccount({ archivedAt: new Date() })).id;
      const open = await s.seedStatement(archived, '2026-01-31', 0n);

      await expectConflict(s.service.cancel(s.owner, accountId, finished.id), ErrorCodes.RECONCILIATION_FINISHED);
      await expectConflict(s.service.cancel(s.owner, archived, open.id), ErrorCodes.ACCOUNT_ARCHIVED);
      await expect(s.service.cancel(s.owner, accountId, 999)).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('list and get', () => {
    it('lists newest first with the open statement first, counts and undoable', async () => {
      const first = await s.seedStatement(accountId, '2026-01-31', 0n, true);
      const second = await s.seedStatement(accountId, '2026-02-28', 0n, true);
      await s.seedTransaction(accountId, '2026-02-01', 1n, second.id);
      await s.seedTransaction(accountId, '2026-02-02', 1n, second.id);

      const withoutOpen = await s.service.list(s.owner, accountId, 1);

      expect(withoutOpen.reconciliations.map((row) => [row.id, row.undoable, row.transaction_count])).toEqual([[second.id, true, 2], [first.id, false, 0]]);

      const open = await s.seedStatement(accountId, '2026-03-31', 0n);
      const withOpen = await s.service.list(s.owner, accountId, 1);

      expect(withOpen.reconciliations.map((row) => [row.id, row.status, row.undoable])).toEqual([
        [open.id, 'open', false],
        [second.id, 'finished', false],
        [first.id, 'finished', false],
      ]);
      expect(withOpen.pagination).toEqual({ page: 1, per_page: 50, total_pages: 1, total_count: 3 });
    });

    it('counts with one grouped query and pages 50 per page', async () => {
      for (let month = 0; month < 51; month++) {
        await s.seedStatement(accountId, new Date(Date.UTC(2020, month, 1)).toISOString().slice(0, 10), 0n, true);
      }

      ReconciliationQuery.countCalls = 0;
      const first = await s.service.list(s.owner, accountId, 1);
      const second = await s.service.list(s.owner, accountId, 2);

      expect([first.reconciliations.length, second.reconciliations.length, first.pagination.total_pages]).toEqual([50, 1, 2]);
      expect(ReconciliationQuery.countCalls).toBe(2);
    });

    it('gets a statement and answers 404 for a sibling account statement or an unknown account', async () => {
      const own = await s.seedStatement(accountId, '2026-02-28', 100_000n);
      const sibling = await s.seedAccount({ name: 'Sibling' });
      const foreign = await s.seedStatement(sibling.id, '2026-02-28', 0n);

      await expect(s.service.get(s.owner, accountId, own.id)).resolves.toMatchObject({ id: own.id, status: 'open', difference: '0.00' });
      await expect(s.service.get(s.owner, accountId, foreign.id)).rejects.toBeInstanceOf(NotFoundException);
      await expect(s.service.get(s.owner, 999, own.id)).rejects.toBeInstanceOf(NotFoundException);
      await expect(s.service.list(s.owner, 999, 1)).rejects.toBeInstanceOf(NotFoundException);
    });
  });
});
