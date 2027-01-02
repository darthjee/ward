import { DataSource, MigrationInterface } from 'typeorm';
import type { MysqlConnectionOptions } from 'typeorm/driver/mysql/MysqlConnectionOptions.js';
import { AccountEditLockout } from '../../../../src/auth/entities/account-edit-lockout.entity.js';
import { AuthorizationRequest } from '../../../../src/auth/entities/authorization-request.entity.js';
import { OrganizationMembership } from '../../../../src/auth/entities/organization-membership.entity.js';
import { Organization } from '../../../../src/auth/entities/organization.entity.js';
import { PasswordResetToken } from '../../../../src/auth/entities/password-reset-token.entity.js';
import { RefreshToken } from '../../../../src/auth/entities/refresh-token.entity.js';
import { User } from '../../../../src/auth/entities/user.entity.js';
import { Account } from '../../../../src/bank/entities/account.entity.js';
import { BillPayment } from '../../../../src/bank/entities/bill-payment.entity.js';
import { Category } from '../../../../src/bank/entities/category.entity.js';
import { CreditCardDetails } from '../../../../src/bank/entities/credit-card-details.entity.js';
import { DebtDetails } from '../../../../src/bank/entities/debt-details.entity.js';
import { InvestmentDetails } from '../../../../src/bank/entities/investment-details.entity.js';
import { ProviderBill } from '../../../../src/bank/entities/provider-bill.entity.js';
import { ProviderExpenseDetails } from '../../../../src/bank/entities/provider-expense-details.entity.js';
import { Reconciliation } from '../../../../src/bank/entities/reconciliation.entity.js';
import { ReminderDelivery } from '../../../../src/bank/entities/reminder-delivery.entity.js';
import { ReminderNotification } from '../../../../src/bank/entities/reminder-notification.entity.js';
import { ReminderPreference } from '../../../../src/bank/entities/reminder-preference.entity.js';
import { Transaction } from '../../../../src/bank/entities/transaction.entity.js';
import { TransferOccurrence } from '../../../../src/bank/entities/transfer-occurrence.entity.js';
import { TransferSchedule } from '../../../../src/bank/entities/transfer-schedule.entity.js';
import { Transfer } from '../../../../src/bank/entities/transfer.entity.js';
import { dataSourceOptions } from '../../../../src/database/data-source.js';
import { AuthCreateUsers20260824120001 } from '../../../../src/database/migrations/20260824120001-auth-create-users.js';
import { AuthCreateRefreshTokens20260824120002 } from '../../../../src/database/migrations/20260824120002-auth-create-refresh-tokens.js';
import { AuthCreateSessions20260824120003 } from '../../../../src/database/migrations/20260824120003-auth-create-sessions.js';
import { AuthSeedDemoUser20260824120004 } from '../../../../src/database/migrations/20260824120004-auth-seed-demo-user.js';
import { AuthCreatePasswordResetTokens20260901120005 } from '../../../../src/database/migrations/20260901120005-auth-create-password-reset-tokens.js';
import { AuthAddUsersIsAdmin20260903120006 } from '../../../../src/database/migrations/20260903120006-auth-add-users-is-admin.js';
import { AuthPromoteDemoUserAdmin20260903120007 } from '../../../../src/database/migrations/20260903120007-auth-promote-demo-user-admin.js';
import { AuthCreateAuthorizationRequests20260903120008 } from '../../../../src/database/migrations/20260903120008-auth-create-authorization-requests.js';
import { AuthAddAuthorizeLockoutColumns20260909120009 } from '../../../../src/database/migrations/20260909120009-auth-add-authorize-lockout-columns.js';
import { AuthCreateAccountEditLockouts20260914120010 } from '../../../../src/database/migrations/20260914120010-auth-create-account-edit-lockouts.js';
import { AuthAddRefreshTokensSession20261018120011 } from '../../../../src/database/migrations/20261018120011-auth-add-refresh-tokens-session.js';
import { AuthAddRefreshTokensRevokedReason20261018120012 } from '../../../../src/database/migrations/20261018120012-auth-add-refresh-tokens-revoked-reason.js';
import { AuthDropSessions20261018120013 } from '../../../../src/database/migrations/20261018120013-auth-drop-sessions.js';
import { AuthAddUsersStatus20261019120014 } from '../../../../src/database/migrations/20261019120014-auth-add-users-status.js';
import { AuthCreateOrganizations20261107120015 } from '../../../../src/database/migrations/20261107120015-auth-create-organizations.js';
import { BankCreateAccounts20261108120016 } from '../../../../src/database/migrations/20261108120016-bank-create-accounts.js';
import { BankCreateTransactions20261108120017 } from '../../../../src/database/migrations/20261108120017-bank-create-transactions.js';
import { BankCreateDebtDetails20261108120018 } from '../../../../src/database/migrations/20261108120018-bank-create-debt-details.js';
import { BankCreateInvestmentDetails20261108120019 } from '../../../../src/database/migrations/20261108120019-bank-create-investment-details.js';
import { BankCreateProviderExpenseDetails20261108120020 } from '../../../../src/database/migrations/20261108120020-bank-create-provider-expense-details.js';
import { BankAddTransactionsSentToAccountantAt20261108120021 } from '../../../../src/database/migrations/20261108120021-bank-add-transactions-sent-to-accountant-at.js';
import { BankAddScheduleFields20261108120022 } from '../../../../src/database/migrations/20261108120022-bank-add-schedule-fields.js';
import { BankCreateBills20261108120023 } from '../../../../src/database/migrations/20261108120023-bank-create-bills.js';
import { AuthAddUsersLocale20261113120024 } from '../../../../src/database/migrations/20261113120024-auth-add-users-locale.js';
import { BankExpandProviderBills20261117120025 } from '../../../../src/database/migrations/20261117120025-bank-expand-provider-bills.js';
import { BankContractProviderBills20261120120026 } from '../../../../src/database/migrations/20261120120026-bank-contract-provider-bills.js';
import { BankCreateReconciliations20261123120027 } from '../../../../src/database/migrations/20261123120027-bank-create-reconciliations.js';
import { BankCreateTransfers20261201120028 } from '../../../../src/database/migrations/20261201120028-bank-create-transfers.js';
import { BankLinkBillPaymentTransfers20261205120029 } from '../../../../src/database/migrations/20261205120029-bank-link-bill-payment-transfers.js';
import { BankAddTransactionsCounterparty20261224120030 } from '../../../../src/database/migrations/20261224120030-bank-add-transactions-counterparty.js';
import { BankCreateCategories20261225120031 } from '../../../../src/database/migrations/20261225120031-bank-create-categories.js';
import { BankCreateCreditCardDetails20261226120032 } from '../../../../src/database/migrations/20261226120032-bank-create-credit-card-details.js';
import { BankCreateReminders20261231120033 } from '../../../../src/database/migrations/20261231120033-bank-create-reminders.js';
import { BankCreateTransferSchedules20261231120034 } from '../../../../src/database/migrations/20261231120034-bank-create-transfer-schedules.js';
import { BankAddTransactionsClassification20261231120035 } from '../../../../src/database/migrations/20261231120035-bank-add-transactions-classification.js';
import { BankCreateReminderNotifications20270101120035 } from '../../../../src/database/migrations/20270101120035-bank-create-reminder-notifications.js';

type MigrationClass = new () => MigrationInterface;
type MysqlOptions = MysqlConnectionOptions;

/**
 * Every migration, in timestamp order, paired with its file's basename (no extension).
 * Passed to TypeORM as classes because the `dist/**` globs in `data-source.ts` don't resolve
 * under `@swc/jest`. A new migration must be added here — the registry integration spec fails
 * otherwise.
 */
export const MIGRATIONS: ReadonlyArray<{ file: string; migration: MigrationClass }> = [
  { file: '20260824120001-auth-create-users', migration: AuthCreateUsers20260824120001 },
  { file: '20260824120002-auth-create-refresh-tokens', migration: AuthCreateRefreshTokens20260824120002 },
  { file: '20260824120003-auth-create-sessions', migration: AuthCreateSessions20260824120003 },
  { file: '20260824120004-auth-seed-demo-user', migration: AuthSeedDemoUser20260824120004 },
  { file: '20260901120005-auth-create-password-reset-tokens', migration: AuthCreatePasswordResetTokens20260901120005 },
  { file: '20260903120006-auth-add-users-is-admin', migration: AuthAddUsersIsAdmin20260903120006 },
  { file: '20260903120007-auth-promote-demo-user-admin', migration: AuthPromoteDemoUserAdmin20260903120007 },
  { file: '20260903120008-auth-create-authorization-requests', migration: AuthCreateAuthorizationRequests20260903120008 },
  { file: '20260909120009-auth-add-authorize-lockout-columns', migration: AuthAddAuthorizeLockoutColumns20260909120009 },
  { file: '20260914120010-auth-create-account-edit-lockouts', migration: AuthCreateAccountEditLockouts20260914120010 },
  { file: '20261018120011-auth-add-refresh-tokens-session', migration: AuthAddRefreshTokensSession20261018120011 },
  { file: '20261018120012-auth-add-refresh-tokens-revoked-reason', migration: AuthAddRefreshTokensRevokedReason20261018120012 },
  { file: '20261018120013-auth-drop-sessions', migration: AuthDropSessions20261018120013 },
  { file: '20261019120014-auth-add-users-status', migration: AuthAddUsersStatus20261019120014 },
  { file: '20261107120015-auth-create-organizations', migration: AuthCreateOrganizations20261107120015 },
  { file: '20261108120016-bank-create-accounts', migration: BankCreateAccounts20261108120016 },
  { file: '20261108120017-bank-create-transactions', migration: BankCreateTransactions20261108120017 },
  { file: '20261108120018-bank-create-debt-details', migration: BankCreateDebtDetails20261108120018 },
  { file: '20261108120019-bank-create-investment-details', migration: BankCreateInvestmentDetails20261108120019 },
  { file: '20261108120020-bank-create-provider-expense-details', migration: BankCreateProviderExpenseDetails20261108120020 },
  { file: '20261108120021-bank-add-transactions-sent-to-accountant-at', migration: BankAddTransactionsSentToAccountantAt20261108120021 },
  { file: '20261108120022-bank-add-schedule-fields', migration: BankAddScheduleFields20261108120022 },
  { file: '20261108120023-bank-create-bills', migration: BankCreateBills20261108120023 },
  { file: '20261113120024-auth-add-users-locale', migration: AuthAddUsersLocale20261113120024 },
  { file: '20261117120025-bank-expand-provider-bills', migration: BankExpandProviderBills20261117120025 },
  { file: '20261120120026-bank-contract-provider-bills', migration: BankContractProviderBills20261120120026 },
  { file: '20261123120027-bank-create-reconciliations', migration: BankCreateReconciliations20261123120027 },
  { file: '20261201120028-bank-create-transfers', migration: BankCreateTransfers20261201120028 },
  { file: '20261205120029-bank-link-bill-payment-transfers', migration: BankLinkBillPaymentTransfers20261205120029 },
  { file: '20261224120030-bank-add-transactions-counterparty', migration: BankAddTransactionsCounterparty20261224120030 },
  { file: '20261225120031-bank-create-categories', migration: BankCreateCategories20261225120031 },
  { file: '20261226120032-bank-create-credit-card-details', migration: BankCreateCreditCardDetails20261226120032 },
  { file: '20261231120033-bank-create-reminders', migration: BankCreateReminders20261231120033 },
  { file: '20261231120034-bank-create-transfer-schedules', migration: BankCreateTransferSchedules20261231120034 },
  { file: '20261231120035-bank-add-transactions-classification', migration: BankAddTransactionsClassification20261231120035 },
  { file: '20270101120035-bank-create-reminder-notifications', migration: BankCreateReminderNotifications20270101120035 },
];

/** Every entity the app maps, so repositories resolve against the test database. */
export const ENTITIES = [
  Account,
  AccountEditLockout,
  AuthorizationRequest,
  ProviderBill,
  BillPayment,
  Category,
  CreditCardDetails,
  DebtDetails,
  InvestmentDetails,
  Organization,
  OrganizationMembership,
  PasswordResetToken,
  ProviderExpenseDetails,
  Reconciliation,
  RefreshToken,
  ReminderDelivery,
  ReminderNotification,
  ReminderPreference,
  Transaction,
  Transfer,
  TransferOccurrence,
  TransferSchedule,
  User,
];

/**
 * Builds the integration-suite connection options: the app's `dataSourceOptions`, pointed at the
 * throwaway test database from `WARD_TEST_MYSQL_*`. Deliberately never falls back
 * to the dev `WARD_MYSQL_*` vars — the suite drops every table, so it refuses to
 * run without an explicit test database name.
 *
 * @param env - the environment to read from (defaults to `process.env`).
 * @returns the TypeORM options for the test database.
 */
export function testDataSourceOptions(env: NodeJS.ProcessEnv = process.env): MysqlOptions {
  const database = env.WARD_TEST_MYSQL_NAME;
  if (!database) {
    throw new Error(
      'WARD_TEST_MYSQL_NAME is not set — refusing to run the integration suite ' +
      '(it drops every table). Run it via `docker-compose run --rm ward_tests yarn test:integration`.',
    );
  }

  return {
    ...(dataSourceOptions as MysqlOptions),
    host: env.WARD_TEST_MYSQL_HOST,
    port: Number(env.WARD_TEST_MYSQL_PORT ?? 3306),
    username: env.WARD_TEST_MYSQL_USER,
    password: env.WARD_TEST_MYSQL_PASSWORD,
    database,
    // The throwaway test MySQL is plaintext — never inherit the app's TLS settings.
    ssl: undefined,
    poolSize: 5,
    entities: ENTITIES,
    migrations: MIGRATIONS.map(({ migration }) => migration),
    migrationsRun: false,
    synchronize: false,
    logging: false,
  };
}

/** How long `createTestDataSource()` keeps retrying while MySQL is still booting. */
export const CONNECT_TIMEOUT_MS = 60_000;
const CONNECT_INTERVAL_MS = 1_000;

/**
 * Creates and initializes a `DataSource` against the test database, retrying every second for up
 * to `CONNECT_TIMEOUT_MS` while MySQL is still booting (`docker-compose run` / the CI job may start
 * before it accepts connections), so no separate wait step is needed.
 *
 * @param timeoutMs - how long to keep retrying before giving up.
 * @returns the initialized data source; callers must `destroy()` it.
 */
export async function createTestDataSource(timeoutMs = CONNECT_TIMEOUT_MS): Promise<DataSource> {
  const options = testDataSourceOptions();
  const deadline = Date.now() + timeoutMs;

  for (;;) {
    try {
      return await new DataSource(options).initialize();
    } catch (error) {
      if (Date.now() >= deadline) {
        const reason = error instanceof Error ? error.message : String(error);
        throw new Error(`Test MySQL did not accept connections within ${timeoutMs / 1000}s: ${reason}`);
      }
      await new Promise((resolve) => setTimeout(resolve, CONNECT_INTERVAL_MS));
    }
  }
}

/**
 * Drops every table in the test database (including TypeORM's `migrations` table), so a spec file
 * starts from an empty schema and runs the migrations it needs itself.
 *
 * @param ds - an initialized test data source.
 * @returns resolves once every table is gone.
 */
export async function resetDatabase(ds: DataSource): Promise<void> {
  const rows: Array<{ name: string }> = await ds.query(
    'SELECT TABLE_NAME AS name FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE()',
  );
  if (rows.length === 0) return;

  const tables = rows.map(({ name }) => `\`${name}\``).join(', ');
  const runner = ds.createQueryRunner();
  try {
    await runner.query('SET FOREIGN_KEY_CHECKS = 0');
    await runner.query(`DROP TABLE IF EXISTS ${tables}`);
  } finally {
    await runner.query('SET FOREIGN_KEY_CHECKS = 1');
    await runner.release();
  }
}

/**
 * Runs the pending migrations up to and including `migrationName` (and none after it), so a spec
 * can seed rows in the pre-migration shape before running its target migration. Uses a short-lived
 * data source whose migration list stops at the target, since `DataSource#runMigrations` always
 * runs every pending migration it knows about.
 *
 * @param ds - an initialized test data source (its options are reused).
 * @param migrationName - the class name of the last migration to run.
 * @returns resolves once `migrationName` has run.
 */
export async function runMigrationsUpTo(ds: DataSource, migrationName: string): Promise<void> {
  const index = MIGRATIONS.findIndex(({ migration }) => migration.name === migrationName);
  if (index === -1) throw new Error(`Unknown migration: ${migrationName}`);

  const migrations = MIGRATIONS.slice(0, index + 1).map(({ migration }) => migration);
  const partial = await new DataSource({ ...(ds.options as MysqlOptions), migrations, poolSize: 1 }).initialize();
  try {
    await partial.runMigrations({ transaction: 'each' });
  } finally {
    await partial.destroy();
  }
}
