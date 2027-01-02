import type { ConflictException } from '@nestjs/common';
import { buildTransactionWriters } from './build-transaction-writers.js';
import { AccountTypeRegistry } from '../../../../src/bank/account-types/account-type.registry.js';
import { ProviderExpenseAccountHandler } from '../../../../src/bank/account-types/provider-expense-account.handler.js';
import { RegularAccountHandler } from '../../../../src/bank/account-types/regular-account.handler.js';
import { CategoryService } from '../../../../src/bank/categories/category.service.js';
import { Account } from '../../../../src/bank/entities/account.entity.js';
import { BillPayment } from '../../../../src/bank/entities/bill-payment.entity.js';
import { Category } from '../../../../src/bank/entities/category.entity.js';
import { ProviderBill } from '../../../../src/bank/entities/provider-bill.entity.js';
import { Reconciliation } from '../../../../src/bank/entities/reconciliation.entity.js';
import { Transaction } from '../../../../src/bank/entities/transaction.entity.js';
import type { LedgerRow } from '../../../../src/bank/transactions/ledger.query.js';
import { TransactionService } from '../../../../src/bank/transactions/transaction.service.js';
import { ownerNotFound } from '../../../../src/core/validation/parse-id.js';
import { buildAccount, NO_BILLS_SUMMARY } from '../account.js';
import { createInMemoryBankRepo } from '../in-memory/in-memory-bank-repos.js';
import { BillLinkQuery } from '../in-memory/in-memory-bill-link.query.js';
import { createInMemoryCategoryRepo } from '../in-memory/in-memory-category-repo.js';
import { PaymentGeneratedQuery } from '../in-memory/in-memory-payment-generated.query.js';
import { TransferCounterpartQuery } from '../in-memory/in-memory-transfer-counterpart.query.js';

/**
 * Builds a stored transaction of the default account (id 5, "Coffee", -12.50).
 * @param {Partial<Transaction>} [overrides] - The fields to override.
 * @returns {Transaction} The transaction.
 */
export function buildTransaction(overrides: Partial<Transaction> = {}): Transaction {
  return Object.assign(new Transaction(), {
    id: 5,
    accountId: 1,
    date: '2026-01-10',
    amount: -1250n,
    description: 'Coffee',
    notes: null,
    counterparty: null,
    sentToAccountantAt: null,
    createdAt: new Date('2026-01-10T00:00:00Z'),
    updatedAt: new Date('2026-01-10T00:00:00Z'),
    ...overrides,
  });
}

/**
 * Builds a ledger row with a running balance.
 * @param {number} id - The row id.
 * @param {bigint} balance - The running balance after the row.
 * @returns {LedgerRow} The ledger row.
 */
export function row(id: number, balance: bigint): LedgerRow {
  return { id, date: '2026-01-10', amount: -100n, description: `t${id}`, notes: null, counterparty: null, categoryId: null, categoryKind: null, classification: null, sentToAccountantAt: null, paymentGenerated: false, reconciliation: null, transferId: null, balance };
}

/**
 * Builds an open reconciliation statement of the default account.
 * @param {Partial<Reconciliation>} [overrides] - The fields to override.
 * @returns {Reconciliation} The statement.
 */
export function buildStatement(overrides: Partial<Reconciliation> = {}): Reconciliation {
  return Object.assign(new Reconciliation(), {
    id: 9,
    accountId: 1,
    statementDate: '2026-01-31',
    statementBalance: 0n,
    reconciledAt: null,
    ...overrides,
  });
}

export interface TransactionServiceSetupOptions {
  /** The owned account; an explicit `null` means "no such account" (default: `buildAccount()`). */
  account?: Account | null;
  /** The stored transaction; an explicit `null` means "no such row" (default: `buildTransaction()`). */
  stored?: Transaction | null;
  /** The statements of the account (open when `reconciledAt` is `null`). */
  statements?: Reconciliation[];
  /** The seeded categories (default: none). */
  categories?: Category[];
}

/**
 * Builds the `TransactionService` and its writers over mocked repositories. Every double is created
 * on each call, so specs never share state.
 * @param {TransactionServiceSetupOptions} [options] - The account, stored transaction and statements.
 * @returns {object} The service, its collaborators and the recording doubles.
 */
export function setupTransactionService(options: TransactionServiceSetupOptions = {}) {
  const account = options.account === undefined ? buildAccount() : options.account;
  const stored = options.stored === undefined ? buildTransaction() : options.stored;
  const statements = options.statements ?? [];
  const accountLocks: string[] = [];
  const statementLocks: string[] = [];
  const categoryRepository = createInMemoryCategoryRepo({ rows: [] });
  categoryRepository.rows.push(...(options.categories ?? []));
  const transactionRepository = {
    create: jest.fn((fields: Partial<Transaction>) => buildTransaction({ id: undefined, ...fields })),
    save: jest.fn(async (transaction: Transaction) => ({ ...transaction, id: transaction.id ?? 42 })),
    findOneBy: jest.fn(async () => stored),
    delete: jest.fn(async () => ({})),
    manager: undefined as unknown,
  };
  // The write transaction's manager: the account row is re-read under a recorded lock, the
  // statement lookups are account-scoped like the real SQL.
  const manager = {
    transaction: jest.fn(async <R>(work: (m: unknown) => Promise<R>): Promise<R> => work(manager)),
    getRepository: (entity: unknown): unknown => {
      if (entity === Account) {
        return { findOne: jest.fn(async ({ lock }: { lock?: { mode: string } }) => {
          if (lock) accountLocks.push(lock.mode);
          return account;
        }) };
      }
      if (entity === Reconciliation) {
        const find = ({ id, accountId }: { id: number; accountId: number }): Reconciliation | null =>
          statements.find((statement) => statement.id === id && statement.accountId === accountId) ?? null;

        return {
          findOneBy: jest.fn(async (where: { id: number; accountId: number }) => find(where)),
          findOne: jest.fn(async ({ where, lock }: { where: { id: number; accountId: number }; lock?: { mode: string } }) => {
            if (lock) statementLocks.push(lock.mode);
            return find(where);
          }),
        };
      }
      if (entity === Category) return categoryRepository;
      return transactionRepository;
    },
  };
  transactionRepository.manager = manager;
  const reconciliationQuery = {
    openStatement: jest.fn(async () => statements.find((statement) => statement.reconciledAt === null) ?? null),
    lockTransactions: jest.fn(async (_manager: unknown, accountId: number, ids: number[]) =>
      stored && stored.accountId === accountId && ids.includes(stored.id)
        ? [{
          id: stored.id, date: stored.date, amount: stored.amount,
          reconciliationId: stored.reconciliationId ?? null, transferId: stored.transferId ?? null,
        }]
        : []),
  };
  const accounts = {
    findOwned: jest.fn(async () => {
      if (!account) {
        throw ownerNotFound();
      }
      return account;
    }),
  };
  const ledgerQuery = {
    count: jest.fn(async () => 0),
    page: jest.fn(async (): Promise<LedgerRow[]> => []),
    openingEffective: jest.fn(async () => 100000n),
    lastReconciledDate: jest.fn(async (): Promise<string | null> => null),
  };
  const billPaymentRepository = createInMemoryBankRepo(BillPayment);
  // Source accounts of the seeded bill payments: 1 belongs to ORGANIZATION (3), 2 to another organization.
  const accountRepository = createInMemoryBankRepo(Account);
  accountRepository.rows.push(
    buildAccount({ id: 1, userId: null, organizationId: 3 }),
    buildAccount({ id: 2, userId: null, organizationId: 4 }),
  );
  const paymentGenerated = new PaymentGeneratedQuery(billPaymentRepository, accountRepository);
  jest.spyOn(paymentGenerated, 'isPaymentGenerated');
  const registry = new AccountTypeRegistry([new RegularAccountHandler(), new ProviderExpenseAccountHandler(NO_BILLS_SUMMARY)]);
  // The rows the counterpart lookup sees (the legs of a seeded transfer).
  const legRepository = createInMemoryBankRepo(Transaction);
  const counterpartQuery = new TransferCounterpartQuery(legRepository, accountRepository, createInMemoryBankRepo(Reconciliation));
  jest.spyOn(counterpartQuery, 'counterparts');
  const providerBillRepository = createInMemoryBankRepo(ProviderBill);
  const billLinks = new BillLinkQuery(billPaymentRepository, accountRepository, providerBillRepository);
  jest.spyOn(billLinks, 'links');
  const { writer, pairWriter } = buildTransactionWriters(
    transactionRepository, { paymentGenerated, reconciliationQuery, registry, counterpartQuery, billLinks },
  );
  const service = new TransactionService(
    transactionRepository as never,
    accounts as never,
    registry,
    ledgerQuery as never,
    writer,
    counterpartQuery as never,
    pairWriter,
    paymentGenerated as never,
    new CategoryService(categoryRepository as never, transactionRepository as never),
    billLinks as never,
  );

  return {
    service, transactionRepository, billPaymentRepository, paymentGenerated, accounts, ledgerQuery, manager, accountLocks, statementLocks, reconciliationQuery,
    accountRepository, legRepository, counterpartQuery, writer, pairWriter, categoryRepository,
    billLinks, providerBillRepository,
  };
}

/**
 * Awaits a promise that must reject with an HTTP exception and answers its `code`.
 * @param {Promise<unknown>} promise - The call expected to reject.
 * @returns {Promise<unknown>} The error code carried by the rejection.
 */
export async function conflictCode(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (error) {
    return ((error as ConflictException).getResponse() as { code?: string }).code;
  }
  throw new Error('expected a rejection');
}

/**
 * Builds a stored category of user 7 (the `PERSONAL` owner).
 * @param {Partial<Category>} [overrides] - The fields to override.
 * @returns {Category} The category.
 */
export function buildCategory(overrides: Partial<Category> = {}): Category {
  return Object.assign(new Category(), {
    id: 20, userId: 7, organizationId: null, name: 'Utilities', kind: 'expense', archivedAt: null, ...overrides,
  });
}
