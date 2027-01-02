import { createInMemoryCategoryRepo, type InMemoryCategoryRepo } from './in-memory-category-repo.js';
import { createInMemoryDetailsRepo, type DetailsRow, type InMemoryDetailsRepo } from './in-memory-details-repo.js';
import { checkOpenKey, wireReconciliationDeletes } from './in-memory-reconciliation-repos.js';
import {
  createInMemoryReminderDeliveryRepo,
  createInMemoryReminderNotificationRepo,
  createInMemoryReminderPreferenceRepo,
  type InMemoryReminderDeliveryRepo,
  type InMemoryReminderNotificationRepo,
  type InMemoryReminderPreferenceRepo,
} from './in-memory-reminder-repos.js';
import { createInMemoryTransferScheduleRepos, type InMemoryTransferScheduleRepos } from './in-memory-transfer-schedule-repos.js';
import { matches, mysqlError, type Where } from './in-memory-where.js';
import { Account } from '../../../../src/bank/entities/account.entity.js';
import { BillPayment } from '../../../../src/bank/entities/bill-payment.entity.js';
import { CreditCardDetails } from '../../../../src/bank/entities/credit-card-details.entity.js';
import { DebtDetails } from '../../../../src/bank/entities/debt-details.entity.js';
import { InvestmentDetails } from '../../../../src/bank/entities/investment-details.entity.js';
import { ProviderBill } from '../../../../src/bank/entities/provider-bill.entity.js';
import { ProviderExpenseDetails } from '../../../../src/bank/entities/provider-expense-details.entity.js';
import { Reconciliation } from '../../../../src/bank/entities/reconciliation.entity.js';
import { Transaction } from '../../../../src/bank/entities/transaction.entity.js';
import { Transfer } from '../../../../src/bank/entities/transfer.entity.js';
import { sameDescription } from '../../../../src/bank/provider-bills/provider-bill-conflicts.js';

// In-memory stand-ins for the `bank_accounts` / `bank_transactions` / `bank_debt_details` /
// `bank_investment_details` / `bank_provider_expense_details` / `bank_credit_card_details` repositories, used by the bank e2e harness (no DB in `backend_tests`). They mimic the DB rules
// the services rely on: the per-owner, case-insensitive active-name unique indexes
// (`ER_DUP_ENTRY`), the transactions' `ON DELETE RESTRICT` FK (`ER_ROW_IS_REFERENCED_2`) and the
// details tables' `ON DELETE CASCADE` FK. Reads return copies, so a failed write
// never leaves a half-mutated row behind (like a rolled-back statement). The real schema is
// covered by the `bank-schema.*.integration-spec.ts` specs.

type Row = { id?: number; createdAt?: Date; updatedAt?: Date };

function compare(a: unknown, b: unknown): number {
  if (typeof a === 'string' && typeof b === 'string') {
    return a.localeCompare(b, 'en', { sensitivity: 'base' });
  }

  return Number(a) - Number(b);
}

export function createInMemoryBankRepo<T extends Row>(
  entity: new () => T,
  checkWrite: (row: T, rows: T[]) => void = () => undefined,
) {
  const rows: T[] = [];
  // The `lock.mode` of every locked `findOne`, so specs can assert a read was taken under a row lock.
  const locks: string[] = [];
  let nextId = 1;
  const copy = (row: T): T => Object.assign(new entity(), row);

  const repo = {
    rows,
    locks,
    create: (fields: Partial<T>): T => Object.assign(new entity(), fields),
    find: async ({ where = {}, order = {}, take }: { where?: Where | Where[]; order?: Record<string, 'ASC' | 'DESC'>; take?: number } = {}) =>
      rows
        .filter((row) => (Array.isArray(where) ? where.some((branch) => matches(row, branch)) : matches(row, where)))
        .sort((a, b) => {
          for (const [field, direction] of Object.entries(order)) {
            const diff = compare((a as never)[field], (b as never)[field]);
            if (diff !== 0) return direction === 'DESC' ? -diff : diff;
          }
          return 0;
        })
        .slice(0, take)
        .map(copy),
    count: async (options: { where?: Where | Where[] } = {}): Promise<number> => (await repo.find(options)).length,
    async findAndCount(options: { where?: Where; order?: Record<string, 'ASC' | 'DESC'>; skip?: number; take?: number }) {
      const all = await repo.find({ where: options.where, order: options.order });
      const start = options.skip ?? 0;

      return [all.slice(start, options.take === undefined ? undefined : start + options.take), all.length] as [T[], number];
    },
    findOneBy: async (where: Where): Promise<T | null> => {
      const row = rows.find((candidate) => matches(candidate, where));
      return row ? copy(row) : null;
    },
    findOne: async ({ where, lock }: { where: Where; lock?: { mode: string } }): Promise<T | null> => {
      if (lock) locks.push(lock.mode);
      return repo.findOneBy(where);
    },
    existsBy: async (where: Where | Where[]): Promise<boolean> => rows.some((row) => [where].flat().some((branch) => matches(row, branch))),
    exists: async ({ where = {} }: { where?: Where | Where[] } = {}): Promise<boolean> => repo.existsBy(where),
    save: async (entityToSave: T): Promise<T> => {
      const now = new Date();
      const index = rows.findIndex((row) => row.id !== undefined && row.id === entityToSave.id);
      const candidate = copy({ ...entityToSave, updatedAt: now });

      if (index === -1) {
        candidate.id = nextId++;
        candidate.createdAt = now;
      }

      checkWrite(candidate, rows.filter((_row, position) => position !== index));

      if (index === -1) {
        rows.push(candidate);
      } else {
        rows[index] = candidate;
      }

      return Object.assign(entityToSave, copy(candidate));
    },
    // A column-only UPDATE: no unique-key check, only the given fields and `updatedAt` change.
    update: async (where: Where, fields: Partial<T>): Promise<{ affected: number }> => {
      const targets = rows.filter((row) => matches(row, where));
      targets.forEach((row) => Object.assign(row, fields, { updatedAt: new Date() }));
      return { affected: targets.length };
    },
    delete: async (where: Where): Promise<{ affected: number }> => {
      const doomed = rows.filter((row) => matches(row, where));
      doomed.forEach((row) => rows.splice(rows.indexOf(row), 1));
      return { affected: doomed.length };
    },
  };

  return repo;
}

export type InMemoryBankRepo<T extends Row> = ReturnType<typeof createInMemoryBankRepo<T>>;

export type InMemoryDebtDetailsRepo = InMemoryDetailsRepo<DebtDetails>;
export type InMemoryInvestmentDetailsRepo = InMemoryDetailsRepo<InvestmentDetails>;
export type InMemoryProviderExpenseDetailsRepo = InMemoryDetailsRepo<ProviderExpenseDetails>;
export type InMemoryCreditCardDetailsRepo = InMemoryDetailsRepo<CreditCardDetails>;

export interface InMemoryBankRepos extends InMemoryTransferScheduleRepos {
  accounts: InMemoryBankRepo<Account>;
  transactions: InMemoryBankRepo<Transaction>;
  bills: InMemoryBankRepo<ProviderBill>;
  billPayments: InMemoryBankRepo<BillPayment>;
  debtDetails: InMemoryDebtDetailsRepo;
  investmentDetails: InMemoryInvestmentDetailsRepo;
  providerExpenseDetails: InMemoryProviderExpenseDetailsRepo;
  creditCardDetails: InMemoryCreditCardDetailsRepo;
  reconciliations: InMemoryBankRepo<Reconciliation>;
  transfers: InMemoryBankRepo<Transfer>;
  categories: InMemoryCategoryRepo;
  reminderPreferences: InMemoryReminderPreferenceRepo;
  reminderDeliveries: InMemoryReminderDeliveryRepo;
  reminderNotifications: InMemoryReminderNotificationRepo;
}

function checkActiveName(account: Account, others: Account[]): void {
  if (account.archivedAt) {
    return;
  }

  const clash = others.some((other) =>
    !other.archivedAt &&
    other.userId === account.userId &&
    other.organizationId === account.organizationId &&
    other.name.toLowerCase() === account.name.toLowerCase());

  if (clash) {
    throw mysqlError('ER_DUP_ENTRY');
  }
}

const unset = (value: number | null | undefined): boolean => value === null || value === undefined;

// The three unique keys of `bank_bill_payments`: `(bill_id)` for one-offs,
// `(provider_bill_id, provider_bill_due_date)` for provider-bill occurrences, and the narrowed
// `(source_account_id, derived_due_date)` for debt occurrences (both ids NULL).
function checkBillPaymentKeys(payment: BillPayment, others: BillPayment[]): void {
  const sameDate = (other: BillPayment): boolean => other.dueDate === payment.dueDate;
  const clash = others.some((other) => {
    if (!unset(payment.billId)) {
      return other.billId === payment.billId;
    }
    if (!unset(payment.providerBillId)) {
      return other.providerBillId === payment.providerBillId && sameDate(other);
    }
    return unset(other.billId) && unset(other.providerBillId) && other.sourceAccountId === payment.sourceAccountId && sameDate(other);
  });

  if (clash) {
    throw mysqlError('ER_DUP_ENTRY');
  }
}

// `(provider_account_id, recurring_description)`: recurring bills of a provider have distinct descriptions.
function checkProviderBillKeys(bill: ProviderBill, others: ProviderBill[]): void {
  if (bill.kind === 'recurring' && others.some((other) =>
    other.kind === 'recurring' && other.providerAccountId === bill.providerAccountId && sameDescription(other.description, bill.description))) {
    throw mysqlError('ER_DUP_ENTRY');
  }
}

const TRANSACTION_REFS = ['paymentTransactionId', 'withdrawalTransactionId', 'chargeTransactionId'] as const;

export function createInMemoryBankRepos(): InMemoryBankRepos {
  const accounts = createInMemoryBankRepo(Account, checkActiveName);
  const transactions = createInMemoryBankRepo(Transaction);
  const createTransaction = transactions.create;
  // Like the nullable column with no default: a new transaction starts unsent.
  transactions.create = (fields: Partial<Transaction>): Transaction =>
    createTransaction({ sentToAccountantAt: null, reconciliationId: null, transferId: null, categoryId: null, ...fields });
  const reconciliations = createInMemoryBankRepo(Reconciliation, checkOpenKey);
  wireReconciliationDeletes(reconciliations, transactions);
  const debtDetails = createInMemoryDetailsRepo(DebtDetails);
  const investmentDetails = createInMemoryDetailsRepo(InvestmentDetails);
  const providerExpenseDetails = createInMemoryDetailsRepo(ProviderExpenseDetails);
  const creditCardDetails = createInMemoryDetailsRepo(CreditCardDetails);
  const bills = createInMemoryBankRepo(ProviderBill, checkProviderBillKeys);
  const createBill = bills.create;
  // Like the column default: a bill is a one-off unless said otherwise.
  // Counts `find()` calls so specs can assert there is no N+1.
  const findBills = bills.find;
  Object.assign(bills, { findCalls: 0 });
  bills.find = async (options) => {
    (bills as unknown as { findCalls: number }).findCalls += 1;
    return findBills(options);
  };
  bills.create = (fields: Partial<ProviderBill>): ProviderBill => createBill({ kind: 'one_off', ...fields });
  const billPayments = createInMemoryBankRepo(BillPayment, checkBillPaymentKeys);
  const deleteAccount = accounts.delete;
  const deleteBill = bills.delete;
  const deleteTransaction = transactions.delete;
  const keep = <T>(rows: T[], predicate: (row: T) => boolean): void => {
    rows.splice(0, rows.length, ...rows.filter(predicate));
  };

  // `bank_bill_payments.bill_id` and `provider_bill_id` are ON DELETE CASCADE.
  bills.delete = async (where: Where) => {
    const doomed = new Set(bills.rows.filter((row) => matches(row, where)).map((row) => row.id));
    const result = await deleteBill(where);
    keep(
      billPayments.rows,
      (row) => (unset(row.billId) || !doomed.has(row.billId as number)) && (unset(row.providerBillId) || !doomed.has(row.providerBillId as number)),
    );
    return result;
  };

  // The payment rows' transaction references are ON DELETE SET NULL.
  transactions.delete = async (where: Where) => {
    const doomed = new Set(transactions.rows.filter((row) => matches(row, where)).map((row) => row.id));
    const result = await deleteTransaction(where);
    for (const payment of billPayments.rows) {
      for (const ref of TRANSACTION_REFS) {
        if (payment[ref] !== null && doomed.has(payment[ref])) payment[ref] = null;
      }
    }
    return result;
  };

  accounts.delete = async (where: Where) => {
    const referenced = accounts.rows
      .filter((row) => matches(row, where))
      .some((row) => transactions.rows.some((transaction) => transaction.accountId === row.id));

    if (referenced) {
      throw mysqlError('ER_ROW_IS_REFERENCED_2');
    }

    const doomed = new Set(accounts.rows.filter((row) => matches(row, where)).map((row) => row.id));
    const result = await deleteAccount(where);
    for (const details of [debtDetails, investmentDetails, providerExpenseDetails, creditCardDetails] as Array<{ rows: DetailsRow[] }>) {
      details.rows.splice(0, details.rows.length, ...details.rows.filter((row) => !doomed.has(row.accountId)));
    }
    // Bills and payments cascade from their provider / source account; paying accounts are SET NULL.
    keep(bills.rows, (row) => !doomed.has(row.providerAccountId));
    keep(billPayments.rows, (row) => !doomed.has(row.sourceAccountId));
    keep(reconciliations.rows, (row) => !doomed.has(row.accountId));
    for (const row of [...bills.rows, ...billPayments.rows, ...debtDetails.rows, ...creditCardDetails.rows]) {
      if (row.payingAccountId !== null && doomed.has(row.payingAccountId)) row.payingAccountId = null;
    }

    return result;
  };

  const transfers = createInMemoryBankRepo(Transfer);
  const deleteTransfer = transfers.delete;
  // `bank_transactions.transfer_id` is ON DELETE RESTRICT: a transfer row outlives its transactions only by error.
  transfers.delete = async (where: Where) => {
    const doomed = new Set(transfers.rows.filter((row) => matches(row, where)).map((row) => row.id));

    if (transactions.rows.some((row) => doomed.has(row.transferId as number))) throw mysqlError('ER_ROW_IS_REFERENCED_2');

    return deleteTransfer(where);
  };

  const schedules = createInMemoryTransferScheduleRepos(accounts, transfers);

  return { ...schedules, accounts, transactions, bills, billPayments, debtDetails, investmentDetails, providerExpenseDetails, creditCardDetails, reconciliations, transfers, categories: createInMemoryCategoryRepo(transactions), reminderPreferences: createInMemoryReminderPreferenceRepo(), reminderDeliveries: createInMemoryReminderDeliveryRepo(), reminderNotifications: createInMemoryReminderNotificationRepo() };
}
