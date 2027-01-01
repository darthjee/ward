import type { DataSource } from 'typeorm';
import {
  ADD_COLUMN_SQL,
  BankAddTransactionsClassification20261231120035,
} from '../../../src/database/migrations/20261231120035-bank-add-transactions-classification.js';
import { insertAccount } from '../../support/database/integration/bank-seed.js';
import { columnInfo } from '../../support/database/integration/schema-inspection.js';
import { createTestDataSource, resetDatabase, runMigrationsUpTo } from '../../support/database/integration/test-data-source.js';

const OWNER = { userId: 1 };
const UPDATED_AT = '2026-01-05 10:00:00';

// description, signed amount, expected classification
const CASES: Array<[string, number, string]> = [
  ['application', 100, 'application'],
  ['APPLICATION', -100, 'application'],
  ['Application', 100, 'application'],
  ['withdrawal', -100, 'withdrawal'],
  ['WithDrawal', 100, 'withdrawal'],
  ['yield', 100, 'yield'],
  ['YIELD', -100, 'yield'],
  ['Yíeld', 100, 'other'],
  ['Applicatión', -100, 'other'],
  ['yield ', 100, 'other'],
  [' yield', -100, 'other'],
  ['Applicatio', 100, 'other'],
  ['Yield of May', 100, 'other'],
  ['Transfer to Fund', -100, 'other'],
];

describe('bank add transactions classification migration (MySQL)', () => {
  let ds: DataSource;
  let investment: number;
  let archived: number;
  let regular: number;

  const run = async (step: 'up' | 'down'): Promise<void> => {
    const runner = ds.createQueryRunner();

    try {
      await new BankAddTransactionsClassification20261231120035()[step](runner);
    } finally {
      await runner.release();
    }
  };

  const insertRow = async (accountId: number, description: string, amount = 100): Promise<number> => {
    const result: { insertId: number } = await ds.query(
      'INSERT INTO bank_transactions (account_id, date, amount, description, updated_at) VALUES (?, \'2025-01-01\', ?, ?, ?)',
      [accountId, amount, description, UPDATED_AT],
    );

    return result.insertId;
  };

  const rows = async (accountId: number): Promise<Array<{ classification: string | null; updated: string }>> =>
    ds.query(
      `SELECT classification, DATE_FORMAT(updated_at, '%Y-%m-%d %H:%i:%s') AS updated
        FROM bank_transactions WHERE account_id = ? ORDER BY id`,
      [accountId],
    );

  const classifications = async (accountId: number): Promise<Array<string | null>> =>
    (await rows(accountId)).map(({ classification }) => classification);

  const investmentAccount = async (name: string, isArchived = false): Promise<number> => {
    const id = await insertAccount(ds, OWNER, name, isArchived);
    await ds.query('UPDATE bank_accounts SET type = \'investment\' WHERE id = ?', [id]);

    return id;
  };

  beforeAll(async () => {
    ds = await createTestDataSource();
  });

  beforeEach(async () => {
    await resetDatabase(ds);
    await runMigrationsUpTo(ds, 'BankCreateTransferSchedules20261231120034');
    investment = await investmentAccount('Fund');
    archived = await investmentAccount('Old fund', true);
    regular = await insertAccount(ds, OWNER, 'Checking');
  });

  afterAll(async () => {
    await ds.destroy();
  });

  it('adds a nullable varchar(16) with no default', async () => {
    await run('up');

    expect(await columnInfo(ds, 'bank_transactions', 'classification')).toMatchObject({
      type: 'varchar(16)',
      nullable: true,
      default: null,
    });
  });

  it('maps the descriptions ignoring letter case only, keeping updated_at', async () => {
    for (const [description, amount] of CASES) {
      await insertRow(investment, description, amount);
    }

    await run('up');

    expect(await rows(investment)).toEqual(CASES.map(([, , classification]) => ({ classification, updated: UPDATED_AT })));
  });

  it('fills archived investment accounts and leaves other account types NULL', async () => {
    await insertRow(archived, 'Yield');
    await insertRow(regular, 'Yield');

    await run('up');

    expect(await classifications(archived)).toEqual(['yield']);
    expect(await classifications(regular)).toEqual([null]);
  });

  it('is harmless to run again and keeps classified rows', async () => {
    const id = await insertRow(investment, 'Yield');
    await run('up');
    await ds.query('UPDATE bank_transactions SET classification = \'application\', updated_at = updated_at WHERE id = ?', [id]);

    await run('up');

    expect(await rows(investment)).toEqual([{ classification: 'application', updated: UPDATED_AT }]);
  });

  it('completes a column added without its backfill', async () => {
    await insertRow(investment, 'Withdrawal');
    await ds.query(ADD_COLUMN_SQL);

    await run('up');

    expect(await classifications(investment)).toEqual(['withdrawal']);
  });

  it('drops the column on down, which may run again', async () => {
    await run('up');

    await run('down');
    await run('down');

    expect(await columnInfo(ds, 'bank_transactions', 'classification')).toBeUndefined();
  });
});
