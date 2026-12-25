import { Account } from '../../../../src/bank/entities/account.entity.js';
import { BillPayment } from '../../../../src/bank/entities/bill-payment.entity.js';
import { Category } from '../../../../src/bank/entities/category.entity.js';
import { Reconciliation } from '../../../../src/bank/entities/reconciliation.entity.js';
import { Transaction } from '../../../../src/bank/entities/transaction.entity.js';
import { Transfer } from '../../../../src/bank/entities/transfer.entity.js';
import { ReconciliationLifecycleWriter } from '../../../../src/bank/reconciliations/reconciliation-lifecycle.writer.js';
import { ReconciliationTicksWriter } from '../../../../src/bank/reconciliations/reconciliation-ticks.writer.js';
import { ReconciliationViewer } from '../../../../src/bank/reconciliations/reconciliation-viewer.js';
import { ReconciliationService } from '../../../../src/bank/reconciliations/reconciliation.service.js';
import type { OwnerContext } from '../../../../src/core/owner/owner-context.js';
import { ownerNotFound } from '../../../../src/core/validation/parse-id.js';
import { buildAccount, PERSONAL } from '../account.js';
import { createInMemoryBankRepos } from '../in-memory/in-memory-bank-repos.js';
import { AccountBalancesQuery } from '../in-memory/in-memory-ledger.query.js';
import { ReconciliationQuery } from '../in-memory/in-memory-reconciliation.query.js';

const ENTITY_NAMES = new Map<unknown, string>([
  [Account, 'Account'], [Reconciliation, 'Reconciliation'], [Transaction, 'Transaction'], [Transfer, 'Transfer'],
]);

/**
 * Builds the reconciliation service graph over the in-memory bank repositories and the in-memory
 * query twins (no DB, no Nest). `lockOrder` records every locked read in the order the writers
 * take them: `Account`, `Reconciliation`, then `Transaction` (the locking select).
 * @returns {object} The services, the repositories, the lock order and seeding helpers.
 */
export function buildReconciliationServices() {
  const repos = createInMemoryBankRepos();
  const lockOrder: string[] = [];
  const query = new ReconciliationQuery(repos.reconciliations as never, repos.transactions as never);
  const balances = new AccountBalancesQuery(repos.transactions as never, repos.reconciliations as never);
  const lockTransactions = query.lockTransactions.bind(query);
  query.lockTransactions = async (...args) => {
    lockOrder.push('Transaction');
    return lockTransactions(...args);
  };
  const lockTicked = query.lockTicked.bind(query);
  query.lockTicked = async (...args) => {
    lockOrder.push('Transaction');
    return lockTicked(...args);
  };

  const repositoryFor = (entity: unknown): Record<string, unknown> => {
    const byEntity = new Map<unknown, unknown>([[Account, repos.accounts], [Transaction, repos.transactions], [Transfer, repos.transfers], [BillPayment, repos.billPayments], [Category, repos.categories]]);
    const repo = (byEntity.get(entity) ?? repos.reconciliations) as Record<string, (...args: unknown[]) => unknown>;

    return {
      ...repo,
      manager,
      findOne: (options: { lock?: { mode: string } }) => {
        if (options.lock?.mode === 'pessimistic_write') lockOrder.push(ENTITY_NAMES.get(entity) as string);
        return repo.findOne(options);
      },
    };
  };
  const manager = {
    getRepository: repositoryFor,
    transaction: async <R>(work: (m: unknown) => Promise<R>): Promise<R> => work(manager),
  };
  const reconciliationRepository = repositoryFor(Reconciliation);
  const viewer = new ReconciliationViewer(balances as never, query as never);
  const lifecycle = new ReconciliationLifecycleWriter(reconciliationRepository as never, query as never, balances as never, viewer);
  const ticks = new ReconciliationTicksWriter(reconciliationRepository as never, query as never, viewer);
  const accounts = {
    findOwned: async (_owner: OwnerContext, id: number): Promise<Account> => {
      const found = await repos.accounts.findOneBy({ id, userId: 7 });

      if (!found) throw ownerNotFound();

      return found;
    },
  };
  const service = new ReconciliationService(reconciliationRepository as never, accounts as never, query as never, viewer, lifecycle, ticks);

  const seedAccount = (fields: Partial<Account> = {}): Promise<Account> =>
    repos.accounts.save(buildAccount({ id: undefined, ...fields }));
  const seedTransaction = (accountId: number, date: string, amount: bigint, reconciliationId: number | null = null): Promise<Transaction> =>
    repos.transactions.save(repos.transactions.create({ accountId, date, amount, description: `${date} ${amount}`, notes: null, reconciliationId }));
  const seedStatement = (accountId: number, statementDate: string, statementBalance: bigint, finished = false): Promise<Reconciliation> =>
    repos.reconciliations.save(repos.reconciliations.create({
      accountId,
      statementDate,
      statementBalance,
      reconciledAt: finished ? new Date('2026-03-01T00:00:00Z') : null,
    }));

  return { repos, manager, lockOrder, query, service, owner: PERSONAL, seedAccount, seedTransaction, seedStatement };
}

export type ReconciliationServices = ReturnType<typeof buildReconciliationServices>;
