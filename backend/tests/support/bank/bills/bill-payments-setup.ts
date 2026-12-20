import type { DataSource, Repository } from 'typeorm';
import { PayingAccountResolver } from '../../../../src/bank/accounts/paying-account.resolver.js';
import { BillPaymentWriter } from '../../../../src/bank/bills/bill-payment.writer.js';
import { Account } from '../../../../src/bank/entities/account.entity.js';
import { BillPayment } from '../../../../src/bank/entities/bill-payment.entity.js';
import { ProviderBill } from '../../../../src/bank/entities/provider-bill.entity.js';
import { Reconciliation } from '../../../../src/bank/entities/reconciliation.entity.js';
import { Transaction } from '../../../../src/bank/entities/transaction.entity.js';
import { ReconciliationQuery } from '../../../../src/bank/reconciliations/reconciliation.query.js';

/** A paid outcome of 10.00 on 2026-01-12, recording the charge; callers set `payingAccountId`. */
export const PAID = { status: 'paid', paidOn: '2026-01-12', amount: 1000n, payingAccountId: 0, recordCharge: true } as const;

/** The owner scope of user 1, who owns every seeded account. */
export const ALICE = { kind: 'user', userId: 1 } as const;

/**
 * Waits long enough for a concurrent write to reach (and block on) a row lock.
 *
 * @param ms - how long to wait, in milliseconds (defaults to 300).
 * @returns a promise resolved after the delay.
 */
export const settle = (ms = 300): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/** The repositories and services the bill payment integration specs work with. */
export interface BillPaymentsSetup {
  accounts: Repository<Account>;
  payments: Repository<BillPayment>;
  transactions: Repository<Transaction>;
  bills: Repository<ProviderBill>;
  reconciliation: ReconciliationQuery;
  writer: BillPaymentWriter;
}

/**
 * Registers a `beforeAll` wiring the repositories, the `ReconciliationQuery` and the
 * `BillPaymentWriter` on the test data source. Call it after `useMigratedDataSource()`, so the
 * data source already exists when the hook runs, and call the returned getter inside hooks/tests.
 *
 * @param getDs - getter for the current test data source.
 * @returns a getter for the wired repositories and services.
 */
export function useBillPaymentsSetup(getDs: () => DataSource): () => BillPaymentsSetup {
  let setup: BillPaymentsSetup;

  beforeAll(() => {
    const ds = getDs();
    const accounts = ds.getRepository(Account);
    const payments = ds.getRepository(BillPayment);
    const transactions = ds.getRepository(Transaction);
    const reconciliation = new ReconciliationQuery(ds.getRepository(Reconciliation), transactions);
    const writer = new BillPaymentWriter(payments, new PayingAccountResolver(accounts), reconciliation);
    setup = { accounts, payments, transactions, bills: ds.getRepository(ProviderBill), reconciliation, writer };
  });

  return () => setup;
}

/**
 * Saves a BRL account of user 1 of the given type, opened 2026-01-01 with a zero balance.
 *
 * @param accounts - the account repository.
 * @param type - the account type (e.g. `regular`, `provider_expense`).
 * @returns the saved account.
 */
export async function insertAccount(accounts: Repository<Account>, type: string): Promise<Account> {
  return accounts.save(accounts.create({
    userId: 1,
    organizationId: null,
    type,
    name: `Account ${Math.random()}`,
    currency: 'BRL',
    openingDate: '2026-01-01',
    openingBalance: 0n,
    archivedAt: null,
  }));
}
