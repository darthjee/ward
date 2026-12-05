import type { MigrationInterface, QueryRunner } from 'typeorm';

const TRANSFERS = 'bank_transfers';
const TRANSACTIONS = 'bank_transactions';
const PAYMENTS = 'bank_bill_payments';

/**
 * The paid payments to link: both transaction rows still exist, are on no transfer yet and mirror
 * each other (the payment's amount is the payment row's and the withdrawal's negated). A payment
 * with a missing side or a non-mirrored amount stays unlinked, as does the charge.
 */
export const QUALIFYING_PAYMENTS_SQL = `SELECT p.\`id\` AS payment_id,
    p.\`payment_transaction_id\` AS payment_transaction_id,
    p.\`withdrawal_transaction_id\` AS withdrawal_transaction_id
  FROM \`${PAYMENTS}\` p
  JOIN \`${TRANSACTIONS}\` tp ON tp.\`id\` = p.\`payment_transaction_id\`
  JOIN \`${TRANSACTIONS}\` tw ON tw.\`id\` = p.\`withdrawal_transaction_id\`
  WHERE p.\`status\` = 'paid'
    AND tp.\`transfer_id\` IS NULL
    AND tw.\`transfer_id\` IS NULL
    AND p.\`amount\` = -tw.\`amount\`
    AND tp.\`amount\` = -tw.\`amount\`
  ORDER BY p.\`id\``;

/** Inserts one empty transfer group row (a transfer has no owner and no other columns). */
export const INSERT_TRANSFER_SQL = `INSERT INTO \`${TRANSFERS}\` (\`created_at\`, \`updated_at\`) VALUES (NOW(), NOW())`;

/** Links the two rows of a pair to their transfer. */
export const LINK_PAIR_SQL = `UPDATE \`${TRANSACTIONS}\` SET \`transfer_id\` = ? WHERE \`id\` IN (?, ?) AND \`transfer_id\` IS NULL`;

/** The transfers a bill payment's payment or withdrawal row is on. */
export const BILL_TRANSFERS_SQL = `SELECT DISTINCT t.\`transfer_id\` AS transfer_id
  FROM \`${TRANSACTIONS}\` t
  JOIN \`${PAYMENTS}\` p ON t.\`id\` IN (p.\`payment_transaction_id\`, p.\`withdrawal_transaction_id\`)
  WHERE t.\`transfer_id\` IS NOT NULL`;

interface QualifyingRow {
  payment_id: number;
  payment_transaction_id: number;
  withdrawal_transaction_id: number;
}

/**
 * Data migration: links the payment (+) and the withdrawal (−) of every existing paid bill
 * payment through a new `bank_transfers` row, so old payments behave like the ones written from
 * now on. One transfer per payment, in payment id order (a per-row loop: the tables are small
 * and no schema change is needed). Each link must touch exactly two rows, otherwise the migration
 * throws. Idempotent: a payment whose rows are already linked no longer qualifies. `down` unlinks every bill pair, including the ones written after `up`, and deletes
 * their transfer rows; manual transfers never involve a bill-payment row and are untouched.
 */
export class BankLinkBillPaymentTransfers20261205120029 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    const rows = (await queryRunner.query(QUALIFYING_PAYMENTS_SQL)) as QualifyingRow[];

    for (const row of rows) {
      const inserted = (await queryRunner.query(INSERT_TRANSFER_SQL)) as { insertId: number };

      const linked = (await queryRunner.query(LINK_PAIR_SQL, [
        inserted.insertId,
        row.payment_transaction_id,
        row.withdrawal_transaction_id,
      ])) as { affectedRows?: number } | undefined;

      // Both rows must be linked (they qualified as unlinked); anything else fails the migration loudly.
      if (linked?.affectedRows !== 2) {
        throw new Error(`Bill payment ${row.payment_id}: expected to link 2 transaction rows, linked ${linked?.affectedRows ?? 0}`);
      }
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    const rows = (await queryRunner.query(BILL_TRANSFERS_SQL)) as Array<{ transfer_id: number }>;
    const ids = rows.map((row) => Number(row.transfer_id));

    if (ids.length === 0) {
      return;
    }

    const list = ids.join(', ');

    await queryRunner.query(`UPDATE \`${TRANSACTIONS}\` SET \`transfer_id\` = NULL WHERE \`transfer_id\` IN (${list})`);
    await queryRunner.query(`DELETE FROM \`${TRANSFERS}\` WHERE \`id\` IN (${list})`);
  }
}
