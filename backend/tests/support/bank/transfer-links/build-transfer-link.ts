import { HttpException } from '@nestjs/common';
import type { Account } from '../../../../src/bank/entities/account.entity.js';
import { BillPayment } from '../../../../src/bank/entities/bill-payment.entity.js';
import { Transaction } from '../../../../src/bank/entities/transaction.entity.js';
import { CounterpartTransactionResolver } from '../../../../src/bank/transfer-links/counterpart-transaction.resolver.js';
import { TransferLinkWriter } from '../../../../src/bank/transfer-links/transfer-link.writer.js';
import { PaymentGeneratedQuery } from '../in-memory/in-memory-payment-generated.query.js';
import { TransferCounterpartQuery } from '../in-memory/in-memory-transfer-counterpart.query.js';
import { buildReconciliationServices } from '../reconciliations/build-reconciliation-services.js';

// The `TransferLinkWriter` graph shared by its specs (`transfer-link.writer`,
// `transfer-link.writer.unlink`). Its lock-recording manager logs every locked read with its mode,
// unlike the one of `build-transfer-pair.ts`, so the two stay separate.

/**
 * Seeds "Checking" (id 1, row −5.00) and "Savings" (id 2, row +5.00), both unlinked, and builds
 * the writer over the in-memory repositories. `locks` records every locked read as
 * `<Entity>:<id>:<mode>` (`Transaction:<id>` for the row lock), in the order it was taken.
 * @returns {Promise<object>} The service graph, the seeded rows and helpers.
 */
export async function buildTransferLink() {
  const context = buildReconciliationServices();
  const { repos, query } = context;
  const checking = await context.seedAccount({ name: 'Checking' });
  const savings = await context.seedAccount({ name: 'Savings' });
  const out = await context.seedTransaction(checking.id, '2026-01-10', -500n);
  const into = await context.seedTransaction(savings.id, '2026-01-11', 500n);
  const locks: string[] = [];
  const manager = {
    ...context.manager,
    getRepository: (entity: { name: string }): Record<string, unknown> => {
      const repo = context.manager.getRepository(entity) as Record<string, (options: never) => unknown>;

      return {
        ...repo,
        manager,
        findOne: (options: { where: { id?: unknown }; lock?: { mode: string } }) => {
          if (options.lock) locks.push(`${entity.name}:${String(options.where.id)}:${options.lock.mode}`);
          return repo.findOne(options as never);
        },
      };
    },
    transaction: async <R>(work: (m: unknown) => Promise<R>): Promise<R> => work(manager),
  };
  const lockTransactions = query.lockTransactions.bind(query);
  query.lockTransactions = async (tx, accountId, ids) => {
    locks.push(...ids.map((id) => `Transaction:${id}`));
    return lockTransactions(tx, accountId, ids);
  };
  const transactionRepository = manager.getRepository(Transaction);
  const writer = new TransferLinkWriter(
    transactionRepository as never,
    new CounterpartTransactionResolver(transactionRepository as never),
    new PaymentGeneratedQuery(repos.billPayments, repos.accounts) as never,
    query as never,
    new TransferCounterpartQuery(repos.transactions, repos.accounts, repos.reconciliations) as never,
  );
  const stored = (id: number): Transaction => repos.transactions.rows.find((row) => row.id === id) as Transaction;
  const account = (id: number): Account => repos.accounts.rows.find((row) => row.id === id) as Account;
  const snapshot = () => ({
    transfers: repos.transfers.rows.map((row) => ({ ...row })),
    transactions: repos.transactions.rows.map((row) => ({ ...row })),
  });
  const generate = (sourceAccountId: number, transactionId: number): void => {
    repos.billPayments.rows.push(Object.assign(new BillPayment(), {
      id: repos.billPayments.rows.length + 1, sourceAccountId, paymentTransactionId: transactionId,
    }));
  };
  const link = (accountId = checking.id, transactionId = out.id, counterpartId = into.id) =>
    writer.link(context.owner, accountId, transactionId, counterpartId);

  return { ...context, checking, savings, out, into, locks, writer, stored, account, snapshot, generate, link };
}

export type TransferLinkSetup = Awaited<ReturnType<typeof buildTransferLink>>;

/**
 * Asserts the promise rejects with an `HttpException`.
 * @param {Promise<unknown>} promise - The call.
 * @returns {Promise<Record<string, unknown>>} The exception's status and response body.
 */
export async function responseOf(promise: Promise<unknown>): Promise<Record<string, unknown>> {
  const error = await promise.catch((caught: unknown) => caught);

  expect(error).toBeInstanceOf(HttpException);
  return { status: (error as HttpException).getStatus(), ...(error as HttpException).getResponse() as object };
}
