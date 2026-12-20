import type { DataSource, Repository } from 'typeorm';
import type { Account } from '../../../src/bank/entities/account.entity.js';
import type { Reconciliation } from '../../../src/bank/entities/reconciliation.entity.js';
import type { Transaction } from '../../../src/bank/entities/transaction.entity.js';
import { isMysqlError } from '../../../src/bank/mysql-errors.js';
import { ReconciliationQuery } from '../../../src/bank/reconciliations/reconciliation.query.js';
import { useMigratedDataSource } from '../../support/database/integration/migrated-data-source.js';
import { insertAccount, insertReconciliation, insertTransaction, reconciliationRepos } from '../../support/bank/reconciliations/reconciliation-seed.js';

describe('reconciliation SQL (MySQL)', () => {
  const dataSource = useMigratedDataSource();
  let ds: DataSource;
  let accounts: Repository<Account>;
  let transactions: Repository<Transaction>;
  let reconciliations: Repository<Reconciliation>;
  let query: ReconciliationQuery;

  beforeAll(() => {
    ds = dataSource();
    ({ accounts, transactions, reconciliations } = reconciliationRepos(ds));
    query = new ReconciliationQuery(reconciliations, transactions);
  });

  describe('ReconciliationQuery', () => {
    const linkOf = async (id: number): Promise<number | null> => (await transactions.findOneByOrFail({ id })).reconciliationId;

    describe('lockTransactions', () => {
      it('returns the narrow columns of the account rows among the ids, by ascending id', async () => {
        const account = await insertAccount(accounts);
        const other = await insertAccount(accounts);
        const a = await insertTransaction(transactions, account.id, '2026-02-01', 5n);
        const b = await insertTransaction(transactions, account.id, '2026-01-15', -3n);
        const foreign = await insertTransaction(transactions, other.id, '2026-02-01', 9n);

        const locked = await ds.transaction((manager) => query.lockTransactions(manager, account.id, [b.id, foreign.id, a.id, 99_999]));

        expect(locked.map((row) => row.id)).toEqual([a.id, b.id]);
        expect(locked[0]).toEqual({ id: a.id, date: '2026-02-01', amount: 5n, reconciliationId: null, transferId: null });
      });
    });

    describe('lockTicked', () => {
      it('returns the ids ticked to the statement of the account, ascending', async () => {
        const account = await insertAccount(accounts);
        const other = await insertAccount(accounts);
        const statement = await insertReconciliation(reconciliations, account.id, '2026-02-28');
        const otherStatement = await insertReconciliation(reconciliations, other.id, '2026-02-28');
        const second = await insertTransaction(transactions, account.id, '2026-02-02', 2n, statement.id);
        const first = await insertTransaction(transactions, account.id, '2026-02-03', 1n, statement.id);
        await insertTransaction(transactions, account.id, '2026-02-04', 3n);
        await insertTransaction(transactions, other.id, '2026-02-01', 4n, otherStatement.id);

        const locked = await ds.transaction((manager) => query.lockTicked(manager, account.id, statement.id));

        expect(locked).toEqual([second.id, first.id].sort((a, b) => a - b));
      });
    });

    describe('tick, untick and untickAfter', () => {
      it('ticks only the given rows of the account', async () => {
        const account = await insertAccount(accounts);
        const other = await insertAccount(accounts);
        const statement = await insertReconciliation(reconciliations, account.id, '2026-02-28');
        const mine = await insertTransaction(transactions, account.id, '2026-02-01', 5n);
        const untouched = await insertTransaction(transactions, account.id, '2026-02-02', 6n);
        const foreign = await insertTransaction(transactions, other.id, '2026-02-01', 7n);

        await ds.transaction((manager) => query.tick(manager, account.id, statement.id, [mine.id, foreign.id]));

        expect(await linkOf(mine.id)).toBe(statement.id);
        expect(await linkOf(untouched.id)).toBeNull();
        expect(await linkOf(foreign.id)).toBeNull();
      });

      it('unticks only rows ticked on that statement, leaving cleared rows alone', async () => {
        const account = await insertAccount(accounts);
        const finished = await insertReconciliation(reconciliations, account.id, '2026-01-31', new Date());
        const open = await insertReconciliation(reconciliations, account.id, '2026-02-28');
        const cleared = await insertTransaction(transactions, account.id, '2026-01-10', 1n, finished.id);
        const ticked = await insertTransaction(transactions, account.id, '2026-02-10', 2n, open.id);
        const free = await insertTransaction(transactions, account.id, '2026-02-11', 3n);

        await ds.transaction((manager) => query.untick(manager, account.id, open.id, [cleared.id, ticked.id, free.id]));

        expect(await linkOf(cleared.id)).toBe(finished.id);
        expect(await linkOf(ticked.id)).toBeNull();
        expect(await linkOf(free.id)).toBeNull();
      });

      it('unticks the rows dated after a new statement date, keeping the boundary', async () => {
        const account = await insertAccount(accounts);
        const open = await insertReconciliation(reconciliations, account.id, '2026-02-28');
        const before = await insertTransaction(transactions, account.id, '2026-02-10', 1n, open.id);
        const boundary = await insertTransaction(transactions, account.id, '2026-02-15', 2n, open.id);
        const after = await insertTransaction(transactions, account.id, '2026-02-16', 3n, open.id);

        await ds.transaction((manager) => query.untickAfter(manager, account.id, open.id, '2026-02-15'));

        expect(await linkOf(before.id)).toBe(open.id);
        expect(await linkOf(boundary.id)).toBe(open.id);
        expect(await linkOf(after.id)).toBeNull();
      });
    });

    describe('markFinished and reopen', () => {
      it('finishes only an open statement and reopens only a finished one, keeping the ticks', async () => {
        const account = await insertAccount(accounts);
        const statement = await insertReconciliation(reconciliations, account.id, '2026-02-28');
        const row = await insertTransaction(transactions, account.id, '2026-02-01', 5n, statement.id);

        expect(await ds.transaction((manager) => query.markFinished(manager, statement.id, new Date()))).toBe(true);
        expect(await ds.transaction((manager) => query.markFinished(manager, statement.id, new Date()))).toBe(false);
        expect((await reconciliations.findOneByOrFail({ id: statement.id })).reconciledAt).not.toBeNull();
        expect(await ds.transaction((manager) => query.reopen(manager, statement.id))).toBe(true);
        expect(await ds.transaction((manager) => query.reopen(manager, statement.id))).toBe(false);
        expect((await reconciliations.findOneByOrFail({ id: statement.id })).reconciledAt).toBeNull();
        expect(await linkOf(row.id)).toBe(statement.id);
      });

      it('fails a reopen with ER_DUP_ENTRY while another statement of the account is open', async () => {
        const account = await insertAccount(accounts);
        const finished = await insertReconciliation(reconciliations, account.id, '2026-01-31', new Date());
        await insertReconciliation(reconciliations, account.id, '2026-02-28');

        const failure = await ds.transaction((manager) => query.reopen(manager, finished.id)).catch((error: unknown) => error);

        expect(isMysqlError(failure, 'ER_DUP_ENTRY')).toBe(true);
      });
    });

    describe('transactionCounts', () => {
      it('counts each statement in one grouped query, with 0 for an empty one', async () => {
        const account = await insertAccount(accounts);
        const first = await insertReconciliation(reconciliations, account.id, '2026-01-31', new Date());
        const second = await insertReconciliation(reconciliations, account.id, '2026-02-28');
        const empty = await insertReconciliation(reconciliations, await insertAccount(accounts).then((other) => other.id), '2026-02-28');
        await insertTransaction(transactions, account.id, '2026-01-10', 1n, first.id);
        await insertTransaction(transactions, account.id, '2026-01-11', 2n, first.id);
        await insertTransaction(transactions, account.id, '2026-02-10', 3n, second.id);
        await insertTransaction(transactions, account.id, '2026-02-11', 4n);

        const counts = await query.transactionCounts([first.id, second.id, empty.id]);

        expect([...counts]).toEqual([[first.id, 2], [second.id, 1], [empty.id, 0]]);
        expect(await query.transactionCounts([])).toEqual(new Map());
      });
    });

    describe('latestFinished and openStatement', () => {
      it('finds the latest finished statement and the open one', async () => {
        const account = await insertAccount(accounts);
        await insertReconciliation(reconciliations, account.id, '2026-01-31', new Date());
        const latest = await insertReconciliation(reconciliations, account.id, '2026-02-28', new Date());
        const open = await insertReconciliation(reconciliations, account.id, '2026-03-31');

        expect((await query.latestFinished(account.id))?.id).toBe(latest.id);
        expect((await query.openStatement(account.id))?.id).toBe(open.id);
        expect((await ds.transaction((manager) => query.openStatement(account.id, manager)))?.id).toBe(open.id);
      });

      it('answers null when there is none', async () => {
        const account = await insertAccount(accounts);

        expect(await query.latestFinished(account.id)).toBeNull();
        expect(await query.openStatement(account.id)).toBeNull();
      });
    });

    describe('hasAny', () => {
      it('is true for an open or a finished statement of the account only, inside or outside a transaction', async () => {
        const open = await insertAccount(accounts);
        const finished = await insertAccount(accounts);
        const none = await insertAccount(accounts);
        await insertReconciliation(reconciliations, open.id, '2026-03-31');
        await insertReconciliation(reconciliations, finished.id, '2026-01-31', new Date());

        expect(await query.hasAny(open.id)).toBe(true);
        expect(await query.hasAny(finished.id)).toBe(true);
        expect(await query.hasAny(none.id)).toBe(false);
        expect(await ds.transaction((manager) => query.hasAny(none.id, manager))).toBe(false);
        expect(await ds.transaction((manager) => query.hasAny(open.id, manager))).toBe(true);
      });
    });

    describe('historyPage', () => {
      it('orders newest first by date then id, open statement first, and counts the total', async () => {
        const account = await insertAccount(accounts);
        const other = await insertAccount(accounts);
        const a = await insertReconciliation(reconciliations, account.id, '2026-01-31', new Date());
        const b = await insertReconciliation(reconciliations, account.id, '2026-02-28', new Date());
        const open = await insertReconciliation(reconciliations, account.id, '2026-03-31');
        await insertReconciliation(reconciliations, other.id, '2026-04-30');

        const page = await query.historyPage(account.id, 1);

        expect(page.rows.map((row) => row.id)).toEqual([open.id, b.id, a.id]);
        expect(page.total).toBe(3);
      });

      it('pages 50 per page', async () => {
        const account = await insertAccount(accounts);
        for (let month = 0; month < 51; month++) {
          const date = new Date(Date.UTC(2020, month, 1)).toISOString().slice(0, 10);
          await insertReconciliation(reconciliations, account.id, date, new Date());
        }

        const first = await query.historyPage(account.id, 1);
        const second = await query.historyPage(account.id, 2);

        expect([first.rows.length, second.rows.length, first.total]).toEqual([50, 1, 51]);
        expect(second.rows[0].statementDate).toBe('2020-01-01');
      });
    });
  });
});
