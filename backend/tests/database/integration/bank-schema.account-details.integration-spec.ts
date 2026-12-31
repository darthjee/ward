import type { DataSource } from 'typeorm';
import { itBehavesLikeAnAccountDetailsTable } from '../../support/database/integration/account-details-table.behavior.js';
import {
  ACCOUNTS,
  CREDIT_CARD_DETAILS,
  DEBT_DETAILS,
  insertAccount,
  insertCreditCardDetails,
  insertDebtDetails,
  insertInvestmentDetails,
  insertProviderExpenseDetails,
  INVESTMENT_DETAILS,
  PROVIDER_EXPENSE_DETAILS,
  PROVIDER_SCHEDULE_COLUMNS,
} from '../../support/database/integration/bank-seed.js';
import { useMigratedDataSource } from '../../support/database/integration/migrated-data-source.js';
import { columnInfo } from '../../support/database/integration/schema-inspection.js';

describe('bank schema (MySQL)', () => {
  const dataSource = useMigratedDataSource();
  let ds: DataSource;

  beforeAll(() => {
    ds = dataSource();
  });

  describe('bank_debt_details', () => {
    it('creates the columns with their types, nullability and defaults', async () => {
      expect(await columnInfo(ds, DEBT_DETAILS, 'account_id')).toMatchObject({ type: 'int', nullable: false });
      expect(await columnInfo(ds, DEBT_DETAILS, 'interest_rate')).toMatchObject({ type: 'decimal(7,4)', nullable: true });
      expect(await columnInfo(ds, DEBT_DETAILS, 'interest_period')).toMatchObject({ type: 'varchar(16)', nullable: true });
      expect(await columnInfo(ds, DEBT_DETAILS, 'instalment_amount')).toMatchObject({ type: 'bigint', nullable: true });
      expect(await columnInfo(ds, DEBT_DETAILS, 'instalment_frequency')).toMatchObject({
        type: 'varchar(16)',
        nullable: false,
        default: 'monthly',
      });
      expect(await columnInfo(ds, DEBT_DETAILS, 'due_day')).toMatchObject({ type: 'tinyint', nullable: true });
      expect(await columnInfo(ds, DEBT_DETAILS, 'due_month')).toMatchObject({ type: 'tinyint', nullable: true });
      expect(await columnInfo(ds, DEBT_DETAILS, 'instalment_count')).toMatchObject({ type: 'int', nullable: true });
    });

    itBehavesLikeAnAccountDetailsTable({ dataSource, table: DEBT_DETAILS, insertDetails: insertDebtDetails, accountName: 'Car loan' });
  });

  describe('bank_investment_details', () => {
    it('creates the columns with their types and nullability', async () => {
      expect(await columnInfo(ds, INVESTMENT_DETAILS, 'account_id')).toMatchObject({ type: 'int', nullable: false });
      expect(await columnInfo(ds, INVESTMENT_DETAILS, 'kind')).toMatchObject({ type: 'varchar(16)', nullable: true });
      expect(await columnInfo(ds, INVESTMENT_DETAILS, 'yield_rate')).toMatchObject({ type: 'decimal(7,4)', nullable: true });
      expect(await columnInfo(ds, INVESTMENT_DETAILS, 'yield_period')).toMatchObject({ type: 'varchar(16)', nullable: true });
      expect(await columnInfo(ds, INVESTMENT_DETAILS, 'maturity_date')).toMatchObject({ type: 'date', nullable: true });
      expect(await columnInfo(ds, INVESTMENT_DETAILS, 'liquidity_days')).toMatchObject({ type: 'int', nullable: true });
    });

    itBehavesLikeAnAccountDetailsTable({
      dataSource,
      table: INVESTMENT_DETAILS,
      insertDetails: insertInvestmentDetails,
      accountName: 'CDB',
    });
  });

  describe('bank_provider_expense_details', () => {
    it('creates the columns with their types, nullability and defaults', async () => {
      expect(await columnInfo(ds, PROVIDER_EXPENSE_DETAILS, 'account_id')).toMatchObject({ type: 'int', nullable: false });
      expect(await columnInfo(ds, PROVIDER_EXPENSE_DETAILS, 'for_accountant')).toMatchObject({
        type: expect.stringMatching(/^tinyint/),
        nullable: false,
        default: '1',
      });
      expect(await columnInfo(ds, PROVIDER_EXPENSE_DETAILS, 'provider_tax_id')).toMatchObject({ type: 'varchar(32)', nullable: true });
    });

    it.each(PROVIDER_SCHEDULE_COLUMNS)('no longer has the provider-level schedule column %s', async (column) => {
      expect(await columnInfo(ds, PROVIDER_EXPENSE_DETAILS, column)).toBeUndefined();
    });

    itBehavesLikeAnAccountDetailsTable({
      dataSource,
      table: PROVIDER_EXPENSE_DETAILS,
      insertDetails: insertProviderExpenseDetails,
      accountName: 'Accountant',
    });
  });

  describe('bank_credit_card_details', () => {
    it('creates the columns with their types, nullability and defaults', async () => {
      expect(await columnInfo(ds, CREDIT_CARD_DETAILS, 'account_id')).toMatchObject({ type: 'int', nullable: false });
      expect(await columnInfo(ds, CREDIT_CARD_DETAILS, 'closing_day')).toMatchObject({ type: 'tinyint', nullable: true });
      expect(await columnInfo(ds, CREDIT_CARD_DETAILS, 'due_day')).toMatchObject({ type: 'tinyint', nullable: true });
      expect(await columnInfo(ds, CREDIT_CARD_DETAILS, 'bills_from')).toMatchObject({ type: 'date', nullable: true });
      expect(await columnInfo(ds, CREDIT_CARD_DETAILS, 'show_in_calendar')).toMatchObject({
        type: expect.stringMatching(/^tinyint/),
        nullable: false,
        default: '1',
      });
      expect(await columnInfo(ds, CREDIT_CARD_DETAILS, 'paying_account_id')).toMatchObject({ type: 'int', nullable: true });
    });

    itBehavesLikeAnAccountDetailsTable({
      dataSource,
      table: CREDIT_CARD_DETAILS,
      insertDetails: insertCreditCardDetails,
      accountName: 'Card',
    });

    it('clears paying_account_id when the paying account is deleted (FK ON DELETE SET NULL)', async () => {
      const cardId = await insertAccount(ds, { userId: 1 }, 'Card with payer');
      const payingId = await insertAccount(ds, { userId: 1 }, 'Card payer');
      await insertCreditCardDetails(ds, cardId);
      await ds.query(`UPDATE ${CREDIT_CARD_DETAILS} SET paying_account_id = ? WHERE account_id = ?`, [payingId, cardId]);

      await ds.query(`DELETE FROM ${ACCOUNTS} WHERE id = ?`, [payingId]);

      expect(await ds.query(`SELECT paying_account_id AS payer FROM ${CREDIT_CARD_DETAILS} WHERE account_id = ?`, [cardId])).toEqual([
        { payer: null },
      ]);
    });
  });
});
