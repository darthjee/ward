import { accountOwnerWhere } from '../../../../src/bank/account-fields.js';
import { AccountTypeRegistry } from '../../../../src/bank/account-types/account-type.registry.js';
import { RegularAccountHandler } from '../../../../src/bank/account-types/regular-account.handler.js';
import { CategoryService } from '../../../../src/bank/categories/category.service.js';
import { Account } from '../../../../src/bank/entities/account.entity.js';
import { Transaction } from '../../../../src/bank/entities/transaction.entity.js';
import { TransactionService } from '../../../../src/bank/transactions/transaction.service.js';
import type { OwnerContext } from '../../../../src/core/owner/owner-context.js';
import { ownerNotFound } from '../../../../src/core/validation/parse-id.js';
import { BillLinkQuery } from '../in-memory/in-memory-bill-link.query.js';
import { PaymentGeneratedQuery } from '../in-memory/in-memory-payment-generated.query.js';
import { TransferCounterpartQuery } from '../in-memory/in-memory-transfer-counterpart.query.js';
import { buildReconciliationServices } from '../reconciliations/build-reconciliation-services.js';
import { buildTransactionWriters } from '../transactions/build-transaction-writers.js';

/**
 * Builds the transaction service and both writers over the in-memory bank repositories, seeded
 * with one transfer of 5.00 from "Checking" (the lower account and transaction ids) to "Savings".
 * `locks` records every `FOR UPDATE` read as `<Entity>:<id>`, in the order it was taken.
 * @param {OwnerContext} [owner] - The owner of both accounts (the personal user 7 by default).
 * @returns {Promise<object>} The service graph, the seeded pair and helpers.
 */
export async function buildTransferPair(owner?: OwnerContext) {
  const context = buildReconciliationServices();
  const { repos, query } = context;
  const resolved = owner ?? context.owner;
  const ownership = resolved.kind === 'user' ? {} : { userId: null, organizationId: resolved.organizationId };
  const checking = await context.seedAccount({ name: 'Checking', ...ownership });
  const savings = await context.seedAccount({ name: 'Savings', ...ownership });
  const transfer = await repos.transfers.save(repos.transfers.create({}));
  const seedLeg = async (accountId: number, amount: bigint): Promise<Transaction> => {
    const leg = await context.seedTransaction(accountId, '2026-01-10', amount);

    return repos.transactions.save(Object.assign(leg, { transferId: transfer.id }));
  };
  const source = await seedLeg(checking.id, -500n);
  const destination = await seedLeg(savings.id, 500n);

  const locks: string[] = [];
  const manager = {
    ...context.manager,
    getRepository: (entity: { name: string }): Record<string, unknown> => {
      const repo = context.manager.getRepository(entity) as Record<string, (options: never) => unknown>;

      return {
        ...repo,
        manager,
        findOne: (options: { where: { id?: unknown }; lock?: { mode: string } }) => {
          if (options.lock?.mode === 'pessimistic_write') locks.push(`${entity.name}:${String(options.where.id)}`);
          return repo.findOne(options as never);
        },
      };
    },
    transaction: jest.fn(async <R>(work: (m: unknown) => Promise<R>): Promise<R> => work(manager)),
  };
  const lockTransactions = query.lockTransactions.bind(query);
  query.lockTransactions = async (tx, accountId, ids) => {
    locks.push(...ids.map((id) => `Transaction:${id}`));
    return lockTransactions(tx, accountId, ids);
  };

  const transactionRepository = manager.getRepository(Transaction);
  const registry = new AccountTypeRegistry([new RegularAccountHandler()]);
  const paymentGenerated = new PaymentGeneratedQuery(repos.billPayments, repos.accounts);
  const counterpartQuery = new TransferCounterpartQuery(repos.transactions, repos.accounts, repos.reconciliations);
  const billLinks = new BillLinkQuery(repos.billPayments, repos.accounts, repos.bills);
  const { writer, pairWriter } = buildTransactionWriters(
    transactionRepository, { paymentGenerated, reconciliationQuery: query, registry, counterpartQuery, billLinks },
  );
  const accounts = {
    findOwned: async (who: OwnerContext, id: number): Promise<Account> => {
      const found = await repos.accounts.findOneBy({ ...accountOwnerWhere(who), id });

      if (!found) throw ownerNotFound();

      return found;
    },
  };
  const service = new TransactionService(
    transactionRepository as never, accounts as never, registry, {} as never, writer, counterpartQuery as never, pairWriter, paymentGenerated as never,
    new CategoryService(repos.categories as never, repos.transactions as never),
    billLinks as never,
  );
  const stored = (id: number): Transaction | undefined => repos.transactions.rows.find((row) => row.id === id);
  const account = (id: number): Account => repos.accounts.rows.find((row) => row.id === id) as Account;

  return {
    ...context, owner: resolved, manager, locks, service, writer, pairWriter, paymentGenerated, counterpartQuery,
    checking, savings, transfer, source, destination, stored, account,
  };
}

export type TransferPair = Awaited<ReturnType<typeof buildTransferPair>>;
