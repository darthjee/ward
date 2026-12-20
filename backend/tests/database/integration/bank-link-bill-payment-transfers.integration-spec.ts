import type { DataSource } from 'typeorm';
import { insertAccount, insertPayment } from '../../support/database/integration/bank-seed.js';
import { createTestDataSource, resetDatabase, runMigrationsUpTo } from '../../support/database/integration/test-data-source.js';
import { BankLinkBillPaymentTransfers20261205120029 } from '../../../src/database/migrations/20261205120029-bank-link-bill-payment-transfers.js';

const OWNER = { userId: 1 };

describe('bank link bill payment transfers migration (MySQL)', () => {
  let ds: DataSource;
  let source: number;
  let paying: number;
  let day = 1;

  const insertTransaction = async (accountId: number, amount: number, transferId: number | null = null): Promise<number> => {
    const result: { insertId: number } = await ds.query(
      'INSERT INTO bank_transactions (account_id, date, amount, description, transfer_id) VALUES (?, \'2026-01-12\', ?, \'T\', ?)',
      [accountId, amount, transferId],
    );

    return result.insertId;
  };

  // A paid payment with its rows; `null` leaves a side out. Each one gets its own nominal due date.
  const seedPayment = async (fields: { payment: number | null; withdrawal: number | null; charge?: number | null; amount?: number; status?: string }) =>
    insertPayment(ds, {
      source_account_id: source,
      due_date: `2026-02-${String(day++).padStart(2, '0')}`,
      status: fields.status ?? 'paid',
      paid_on: '2026-01-12',
      amount: fields.amount ?? 1000,
      paying_account_id: paying,
      payment_transaction_id: fields.payment,
      withdrawal_transaction_id: fields.withdrawal,
      charge_transaction_id: fields.charge ?? null,
    });

  // Runs a migration step on its own query runner, released afterwards (the pool is small).
  const run = async (step: 'up' | 'down'): Promise<void> => {
    const runner = ds.createQueryRunner();

    try {
      await new BankLinkBillPaymentTransfers20261205120029()[step](runner);
    } finally {
      await runner.release();
    }
  };

  const transferOf = async (id: number): Promise<number | null> =>
    ((await ds.query('SELECT transfer_id FROM bank_transactions WHERE id = ?', [id])) as Array<{ transfer_id: number | null }>)[0].transfer_id;

  const countTransfers = async (): Promise<number> =>
    Number(((await ds.query('SELECT COUNT(*) AS n FROM bank_transfers')) as Array<{ n: string }>)[0].n);

  beforeAll(async () => {
    ds = await createTestDataSource();
  });

  beforeEach(async () => {
    await resetDatabase(ds);
    await runMigrationsUpTo(ds, 'BankCreateTransfers20261201120028');
    source = await insertAccount(ds, OWNER, 'Provider');
    paying = await insertAccount(ds, OWNER, 'Checking');
    day = 1;
  });

  afterAll(async () => {
    await ds.destroy();
  });

  async function seed() {
    const good = { payment: await insertTransaction(source, 1000), withdrawal: await insertTransaction(paying, -1000), charge: await insertTransaction(source, -1000) };
    const goodNoCharge = { payment: await insertTransaction(source, 500), withdrawal: await insertTransaction(paying, -500) };
    const missingSide = { payment: await insertTransaction(source, 700) };
    const mismatch = { payment: await insertTransaction(source, 900), withdrawal: await insertTransaction(paying, -800) };
    const skipped = { payment: null, withdrawal: null };
    const manualTransfer = (await ds.query('INSERT INTO bank_transfers (created_at, updated_at) VALUES (NOW(), NOW())') as { insertId: number }).insertId;
    const manual = { out: await insertTransaction(paying, -300, manualTransfer), in: await insertTransaction(source, 300, manualTransfer) };

    await seedPayment({ ...good, amount: 1000 });
    await seedPayment({ ...goodNoCharge, amount: 500 });
    await seedPayment({ payment: missingSide.payment, withdrawal: null, amount: 700 });
    await seedPayment({ ...mismatch, amount: 900 });
    await seedPayment({ ...skipped, status: 'skipped' });

    return { good, goodNoCharge, missingSide, mismatch, manual, manualTransfer };
  }

  it('links only the qualifying payments, never the charge, and leaves manual transfers alone', async () => {
    const rows = await seed();

    await run('up');

    const goodTransfer = await transferOf(rows.good.payment);
    const noChargeTransfer = await transferOf(rows.goodNoCharge.payment);
    expect(goodTransfer).not.toBeNull();
    expect(await transferOf(rows.good.withdrawal)).toBe(goodTransfer);
    expect(await transferOf(rows.good.charge)).toBeNull();
    expect(noChargeTransfer).not.toBeNull();
    expect(noChargeTransfer).not.toBe(goodTransfer);
    expect(await transferOf(rows.goodNoCharge.withdrawal)).toBe(noChargeTransfer);
    expect(await transferOf(rows.missingSide.payment)).toBeNull();
    expect(await transferOf(rows.mismatch.payment)).toBeNull();
    expect(await transferOf(rows.mismatch.withdrawal)).toBeNull();
    expect(await transferOf(rows.manual.out)).toBe(rows.manualTransfer);
    expect(await transferOf(rows.manual.in)).toBe(rows.manualTransfer);
    expect(await countTransfers()).toBe(3);
  });

  it('is idempotent: a second run links nothing more', async () => {
    await seed();

    await run('up');
    await run('up');

    expect(await countTransfers()).toBe(3);
  });

  it('down unlinks the bill pairs and removes their transfers, keeping the manual transfer', async () => {
    const rows = await seed();
    await run('up');

    await run('down');

    expect(await transferOf(rows.good.payment)).toBeNull();
    expect(await transferOf(rows.good.withdrawal)).toBeNull();
    expect(await transferOf(rows.goodNoCharge.payment)).toBeNull();
    expect(await transferOf(rows.manual.out)).toBe(rows.manualTransfer);
    expect(await countTransfers()).toBe(1);
  });
});
