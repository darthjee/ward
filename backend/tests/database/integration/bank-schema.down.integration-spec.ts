import type { DataSource } from 'typeorm';
import {
  ACCOUNTS,
  BILL_PAYMENTS,
  BILLS,
  CATEGORIES,
  CREDIT_CARD_DETAILS,
  DEBT_DETAILS,
  INVESTMENT_DETAILS,
  OLD_BILLS,
  PROVIDER_EXPENSE_DETAILS,
  PROVIDER_SCHEDULE_COLUMNS,
  RECONCILIATIONS,
  REMINDER_NOTIFICATIONS,
  TRANSACTIONS,
  TRANSFERS,
} from '../../support/database/integration/bank-seed.js';
import { useMigratedDataSource } from '../../support/database/integration/migrated-data-source.js';
import { columnInfo, tableNames } from '../../support/database/integration/schema-inspection.js';

describe('bank schema (MySQL)', () => {
  const dataSource = useMigratedDataSource();
  let ds: DataSource;

  beforeAll(() => {
    ds = dataSource();
  });

  describe('down', () => {
    it('drops the reminder notifications and the in-app flag, then the classification column, then the transfer schedule tables, then the reminder tables, then bank_credit_card_details, then bank_categories and the transactions link, then counterparty, then bank_transfers, then bank_reconciliations, restores the provider schedule, drops the bill tables, then the schedule fields, then sent_to_accountant_at, then bank_provider_expense_details, bank_investment_details, bank_debt_details, then bank_transactions, then bank_accounts', async () => {
      // First undo the reminder notifications.
      await ds.undoLastMigration();
      expect(await tableNames(ds)).not.toContain(REMINDER_NOTIFICATIONS);
      // Then undo the transaction classification.
      await ds.undoLastMigration();
      expect(await columnInfo(ds, TRANSACTIONS, 'classification')).toBeUndefined();
      // Then undo the transfer schedules.
      await ds.undoLastMigration();
      expect((await tableNames(ds)).filter((name) => /^bank_transfer_/.test(name))).toEqual([]);
      // Then undo the reminders.
      await ds.undoLastMigration();
      expect((await tableNames(ds)).filter((name) => name.startsWith('bank_reminder_'))).toEqual([]);
      // Then undo the credit card details.
      await ds.undoLastMigration();
      expect(await tableNames(ds)).not.toContain(CREDIT_CARD_DETAILS);
      expect(await tableNames(ds)).toContain(CATEGORIES);
      // Then undo the categories (drops the table and the transactions link).
      await ds.undoLastMigration();
      expect(await tableNames(ds)).not.toContain(CATEGORIES);
      expect(await columnInfo(ds, TRANSACTIONS, 'category_id')).toBeUndefined();
      // Then undo the counterparty column, then the bill payment transfers link (data only), then
      // the transfers (drops the table and the transactions link).
      await ds.undoLastMigration();
      expect(await columnInfo(ds, TRANSACTIONS, 'counterparty')).toBeUndefined();
      await ds.undoLastMigration();
      await ds.undoLastMigration();
      expect(await tableNames(ds)).not.toContain(TRANSFERS);
      expect(await columnInfo(ds, TRANSACTIONS, 'transfer_id')).toBeUndefined();
      expect(await tableNames(ds)).toContain(RECONCILIATIONS);
      // Then undo the reconciliations (drops the table and the transactions link).
      await ds.undoLastMigration();
      expect(await tableNames(ds)).not.toContain(RECONCILIATIONS);
      expect(await columnInfo(ds, TRANSACTIONS, 'reconciliation_id')).toBeUndefined();
      // Then undo the provider-bills contract (re-adds the provider schedule columns), then the
      // provider-bills expand (back to bank_bills), then the later, non-bank auth locale migration.
      await ds.undoLastMigration();
      for (const column of PROVIDER_SCHEDULE_COLUMNS) {
        expect(await columnInfo(ds, PROVIDER_EXPENSE_DETAILS, column)).toBeDefined();
      }
      await ds.undoLastMigration();
      await ds.undoLastMigration();
      expect(await tableNames(ds)).toContain(OLD_BILLS);
      expect(await tableNames(ds)).not.toContain(BILLS);
      await ds.undoLastMigration();
      expect(await tableNames(ds)).not.toContain(BILL_PAYMENTS);
      expect(await tableNames(ds)).not.toContain(OLD_BILLS);
      expect(await columnInfo(ds, DEBT_DETAILS, 'bills_from')).toBeDefined();

      await ds.undoLastMigration();
      for (const table of [DEBT_DETAILS, PROVIDER_EXPENSE_DETAILS]) {
        expect(await columnInfo(ds, table, 'bills_from')).toBeUndefined();
        expect(await columnInfo(ds, table, 'show_in_calendar')).toBeUndefined();
        expect(await columnInfo(ds, table, 'paying_account_id')).toBeUndefined();
      }
      expect(await columnInfo(ds, TRANSACTIONS, 'sent_to_accountant_at')).toBeDefined();

      await ds.undoLastMigration();
      expect(await columnInfo(ds, TRANSACTIONS, 'sent_to_accountant_at')).toBeUndefined();
      expect(await tableNames(ds)).toContain(PROVIDER_EXPENSE_DETAILS);

      await ds.undoLastMigration();
      expect(await tableNames(ds)).not.toContain(PROVIDER_EXPENSE_DETAILS);
      expect(await tableNames(ds)).toContain(INVESTMENT_DETAILS);

      await ds.undoLastMigration();
      expect(await tableNames(ds)).not.toContain(INVESTMENT_DETAILS);
      expect(await tableNames(ds)).toContain(DEBT_DETAILS);

      await ds.undoLastMigration();
      expect(await tableNames(ds)).not.toContain(DEBT_DETAILS);
      expect(await tableNames(ds)).toContain(TRANSACTIONS);

      await ds.undoLastMigration();
      expect(await tableNames(ds)).not.toContain(TRANSACTIONS);
      expect(await tableNames(ds)).toContain(ACCOUNTS);

      await ds.undoLastMigration();
      expect(await tableNames(ds)).not.toContain(ACCOUNTS);
    });
  });
});
