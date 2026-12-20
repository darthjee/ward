import type { Repository } from 'typeorm';
import { AccountBalancesQuery } from '../../../src/bank/accounts/account-balances.query.js';
import type { Account } from '../../../src/bank/entities/account.entity.js';
import type { Reconciliation } from '../../../src/bank/entities/reconciliation.entity.js';
import type { Transaction } from '../../../src/bank/entities/transaction.entity.js';
import { reconciliationDifference } from '../../../src/bank/reconciliations/reconciliation-balance.js';
import { LedgerQuery } from '../../../src/bank/transactions/ledger.query.js';
import type { OwnerScope } from '../../../src/core/owner/owner-context.js';
import { useMigratedDataSource } from '../../support/database/integration/migrated-data-source.js';
import {
  finish,
  insertAccount,
  insertReconciliation,
  insertTransaction,
  reconciliationRepos,
  undo,
} from '../../support/bank/reconciliations/reconciliation-seed.js';

const ALICE: OwnerScope = { kind: 'user', userId: 1 };

describe('reconciliation SQL (MySQL)', () => {
  const dataSource = useMigratedDataSource();
  let accounts: Repository<Account>;
  let transactions: Repository<Transaction>;
  let reconciliations: Repository<Reconciliation>;
  let ledger: LedgerQuery;
  let balances: AccountBalancesQuery;

  beforeAll(() => {
    ({ accounts, transactions, reconciliations } = reconciliationRepos(dataSource()));
    ledger = new LedgerQuery(transactions);
    balances = new AccountBalancesQuery(transactions);
  });

  describe('clearedBalance', () => {
    it('is the opening balance when nothing is cleared', async () => {
      const account = await insertAccount(accounts);

      expect(await balances.clearedBalance(account)).toBe(10_000n);
    });

    it('counts the rows of finished statements only, and not rows before the opening date', async () => {
      const account = await insertAccount(accounts, { openingDate: '2026-11-01' });
      const finished = await insertReconciliation(reconciliations, account.id, '2026-11-30', new Date());
      const open = await insertReconciliation(reconciliations, account.id, '2026-12-31');
      await insertTransaction(transactions, account.id, '2026-11-05', 300n, finished.id);
      await insertTransaction(transactions, account.id, '2026-10-05', 9_999n, finished.id);
      await insertTransaction(transactions, account.id, '2026-12-05', 50n, open.id);
      await insertTransaction(transactions, account.id, '2026-11-06', 7n);

      expect(await balances.clearedBalance(account)).toBe(10_300n);
    });

    it('never counts a row of another account linked to this account statement', async () => {
      const account = await insertAccount(accounts);
      const other = await insertAccount(accounts);
      const finished = await insertReconciliation(reconciliations, account.id, '2026-11-30', new Date());
      await insertTransaction(transactions, other.id, '2026-11-05', 777n, finished.id);

      expect(await balances.clearedBalance(account)).toBe(10_000n);
    });

    it('follows a finish, an undo and a second statement', async () => {
      const account = await insertAccount(accounts);
      const first = await insertReconciliation(reconciliations, account.id, '2026-09-30');
      await insertTransaction(transactions, account.id, '2026-09-01', 300n, first.id);
      expect(await balances.clearedBalance(account)).toBe(10_000n);

      await finish(reconciliations, first);
      expect(await balances.clearedBalance(account)).toBe(10_300n);

      const second = await insertReconciliation(reconciliations, account.id, '2026-10-31');
      await insertTransaction(transactions, account.id, '2026-10-01', -100n, second.id);
      expect(await balances.clearedBalance(account)).toBe(10_300n);

      await finish(reconciliations, second);
      expect(await balances.clearedBalance(account)).toBe(10_200n);

      await undo(reconciliations, second);
      expect(await balances.clearedBalance(account)).toBe(10_300n);
    });

    it('balances a debt account with negative values (difference 0)', async () => {
      const account = await insertAccount(accounts, { type: 'debt', openingBalance: -50_000n });
      const statement = await insertReconciliation(reconciliations, account.id, '2026-10-31', null, -48_000n);
      await insertTransaction(transactions, account.id, '2026-10-01', 2_000n, statement.id);

      const cleared = await balances.clearedBalance(account);
      const ticked = await balances.tickedSum(account.id, statement.id);

      expect(reconciliationDifference(statement.statementBalance, cleared, ticked)).toBe(0n);
    });

    it('balances a zero-row statement against the opening balance', async () => {
      const account = await insertAccount(accounts, { openingBalance: 12_000n });
      const statement = await insertReconciliation(reconciliations, account.id, '2026-10-31', null, 12_000n);

      const cleared = await balances.clearedBalance(account);
      const ticked = await balances.tickedSum(account.id, statement.id);

      expect(ticked).toBe(0n);
      expect(reconciliationDifference(statement.statementBalance, cleared, ticked)).toBe(0n);
    });

    it('keeps full precision near the 10^13 bound', async () => {
      const account = await insertAccount(accounts, { openingBalance: 9_999_999_999_000n });
      const finished = await insertReconciliation(reconciliations, account.id, '2026-10-31', new Date());
      await insertTransaction(transactions, account.id, '2026-10-01', 999n, finished.id);

      expect(await balances.clearedBalance(account)).toBe(9_999_999_999_999n);
    });
  });

  describe('tickedSum', () => {
    it('sums only the rows linked to the statement and the account', async () => {
      const account = await insertAccount(accounts);
      const other = await insertAccount(accounts);
      const statement = await insertReconciliation(reconciliations, account.id, '2026-10-31');
      await insertTransaction(transactions, account.id, '2026-10-01', 100n, statement.id);
      await insertTransaction(transactions, account.id, '2026-10-02', 50n, statement.id);
      await insertTransaction(transactions, account.id, '2026-10-03', 9n);
      await insertTransaction(transactions, other.id, '2026-10-04', 700n, statement.id);

      expect(await balances.tickedSum(account.id, statement.id)).toBe(150n);
    });
  });

  describe('ledger reconciliation', () => {
    it('is null when uncleared, open or finished with its statement date, and keeps the running balance', async () => {
      const account = await insertAccount(accounts, { openingBalance: 0n });
      const finished = await insertReconciliation(reconciliations, account.id, '2026-09-30', new Date());
      const open = await insertReconciliation(reconciliations, account.id, '2026-10-31');
      await insertTransaction(transactions, account.id, '2026-09-01', 1n, finished.id);
      await insertTransaction(transactions, account.id, '2026-10-01', 2n, open.id);
      await insertTransaction(transactions, account.id, '2026-10-02', 4n);

      const rows = await ledger.page(ALICE, account, 1, 50);

      expect(rows.map((row) => [row.reconciliation, row.balance])).toEqual([
        [null, 7n],
        [{ id: open.id, status: 'open', statementDate: '2026-10-31' }, 3n],
        [{ id: finished.id, status: 'finished', statementDate: '2026-09-30' }, 1n],
      ]);
    });

    it('yields null for a row linked to a statement of another account', async () => {
      const account = await insertAccount(accounts);
      const other = await insertAccount(accounts);
      const foreign = await insertReconciliation(reconciliations, other.id, '2026-10-31');
      await insertTransaction(transactions, account.id, '2026-10-01', 2n, foreign.id);

      expect((await ledger.page(ALICE, account, 1, 50)).map((row) => row.reconciliation)).toEqual([null]);
    });
  });

  describe('lastReconciledDate', () => {
    it('is the latest finished statement date, ignoring the open one', async () => {
      const account = await insertAccount(accounts);
      await insertReconciliation(reconciliations, account.id, '2026-08-31', new Date());
      await insertReconciliation(reconciliations, account.id, '2026-09-30', new Date());
      await insertReconciliation(reconciliations, account.id, '2026-10-31');

      expect(await ledger.lastReconciledDate(account.id)).toBe('2026-09-30');
    });

    it('is null when there is no finished statement', async () => {
      const account = await insertAccount(accounts);
      await insertReconciliation(reconciliations, account.id, '2026-10-31');

      expect(await ledger.lastReconciledDate(account.id)).toBeNull();
    });
  });
});
