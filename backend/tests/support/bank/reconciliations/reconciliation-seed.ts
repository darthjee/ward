import type { DataSource, Repository, UpdateResult } from 'typeorm';
import { Account } from '../../../../src/bank/entities/account.entity.js';
import { Reconciliation } from '../../../../src/bank/entities/reconciliation.entity.js';
import { Transaction } from '../../../../src/bank/entities/transaction.entity.js';

/** The repositories the reconciliation integration specs seed through. */
export interface ReconciliationRepos {
  accounts: Repository<Account>;
  transactions: Repository<Transaction>;
  reconciliations: Repository<Reconciliation>;
}

/**
 * Gets the account, transaction and reconciliation repositories of a data source.
 *
 * @param ds - an initialized test data source.
 * @returns the three repositories.
 */
export function reconciliationRepos(ds: DataSource): ReconciliationRepos {
  return {
    accounts: ds.getRepository(Account),
    transactions: ds.getRepository(Transaction),
    reconciliations: ds.getRepository(Reconciliation),
  };
}

/**
 * Saves a regular BRL account of user 1, opened 2026-01-01 with a 100.00 balance, unless overridden.
 *
 * @param accounts - the account repository.
 * @param fields - the fields overriding the defaults.
 * @returns the saved account.
 */
export async function insertAccount(accounts: Repository<Account>, fields: Partial<Account> = {}): Promise<Account> {
  return accounts.save(accounts.create({
    userId: 1,
    organizationId: null,
    type: 'regular',
    name: `Account ${Math.random()}`,
    currency: 'BRL',
    openingDate: '2026-01-01',
    openingBalance: 10_000n,
    ...fields,
  }));
}

/**
 * Saves a transaction, optionally ticked to (or cleared by) a statement.
 *
 * @param transactions - the transaction repository.
 * @param accountId - the account the transaction belongs to.
 * @param date - the transaction date (`YYYY-MM-DD`).
 * @param amount - the amount, in cents.
 * @param reconciliationId - the linked statement, or null (defaults to null).
 * @returns the saved transaction.
 */
export async function insertTransaction(
  transactions: Repository<Transaction>,
  accountId: number,
  date: string,
  amount: bigint,
  reconciliationId: number | null = null,
): Promise<Transaction> {
  return transactions.save(transactions.create({ accountId, date, amount, description: `${date} ${amount}`, reconciliationId }));
}

/**
 * Saves a reconciliation statement, open unless `reconciledAt` is given.
 *
 * @param reconciliations - the reconciliation repository.
 * @param accountId - the account the statement belongs to.
 * @param statementDate - the statement date (`YYYY-MM-DD`).
 * @param reconciledAt - when the statement was finished, or null for an open one (defaults to null).
 * @param statementBalance - the statement balance, in cents (defaults to 0).
 * @returns the saved statement.
 */
export async function insertReconciliation(
  reconciliations: Repository<Reconciliation>,
  accountId: number,
  statementDate: string,
  reconciledAt: Date | null = null,
  statementBalance = 0n,
): Promise<Reconciliation> {
  return reconciliations.save(reconciliations.create({ accountId, statementDate, statementBalance, reconciledAt }));
}

/**
 * Marks a statement finished now.
 *
 * @param reconciliations - the reconciliation repository.
 * @param statement - the statement to finish.
 * @returns the update result.
 */
export function finish(reconciliations: Repository<Reconciliation>, statement: Reconciliation): Promise<UpdateResult> {
  return reconciliations.update({ id: statement.id }, { reconciledAt: new Date() });
}

/**
 * Reopens a finished statement.
 *
 * @param reconciliations - the reconciliation repository.
 * @param statement - the statement to reopen.
 * @returns the update result.
 */
export function undo(reconciliations: Repository<Reconciliation>, statement: Reconciliation): Promise<UpdateResult> {
  return reconciliations.update({ id: statement.id }, { reconciledAt: null });
}
