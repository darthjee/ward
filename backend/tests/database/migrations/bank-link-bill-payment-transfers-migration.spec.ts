import {
  BankLinkBillPaymentTransfers20261205120029,
  BILL_TRANSFERS_SQL,
  INSERT_TRANSFER_SQL,
  LINK_PAIR_SQL,
  QUALIFYING_PAYMENTS_SQL,
} from '../../../src/database/migrations/20261205120029-bank-link-bill-payment-transfers.js';
import { asQueryRunner, fakeQueryRunner } from '../../support/database/fake-query-runner.js';

describe('BankLinkBillPaymentTransfers20261205120029', () => {
  const migration = new BankLinkBillPaymentTransfers20261205120029();

  describe('qualifying payments', () => {
    it('keeps only paid payments whose two rows exist, are unlinked and mirror each other', () => {
      expect(QUALIFYING_PAYMENTS_SQL).toContain('JOIN `bank_transactions` tp ON tp.`id` = p.`payment_transaction_id`');
      expect(QUALIFYING_PAYMENTS_SQL).toContain('JOIN `bank_transactions` tw ON tw.`id` = p.`withdrawal_transaction_id`');
      expect(QUALIFYING_PAYMENTS_SQL).toContain('p.`status` = \'paid\'');
      expect(QUALIFYING_PAYMENTS_SQL).toContain('tp.`transfer_id` IS NULL');
      expect(QUALIFYING_PAYMENTS_SQL).toContain('tw.`transfer_id` IS NULL');
      expect(QUALIFYING_PAYMENTS_SQL).toContain('p.`amount` = -tw.`amount`');
      expect(QUALIFYING_PAYMENTS_SQL).toContain('ORDER BY p.`id`');
    });

    it('never mentions the charge column', () => {
      expect(QUALIFYING_PAYMENTS_SQL).not.toContain('charge');
    });
  });

  describe('up', () => {
    it('inserts one transfer per qualifying payment, in order, and links its two rows', async () => {
      const runner = fakeQueryRunner();
      let nextTransfer = 40;
      runner.query.mockImplementation(async (sql: string) => {
        if (sql === QUALIFYING_PAYMENTS_SQL) {
          return [
            { payment_id: 1, payment_transaction_id: 10, withdrawal_transaction_id: 11 },
            { payment_id: 2, payment_transaction_id: 20, withdrawal_transaction_id: 21 },
          ];
        }

        return sql === INSERT_TRANSFER_SQL ? { insertId: nextTransfer++ } : { affectedRows: 2 };
      });

      await migration.up(asQueryRunner(runner));

      expect(runner.query.mock.calls).toEqual([
        [QUALIFYING_PAYMENTS_SQL],
        [INSERT_TRANSFER_SQL],
        [LINK_PAIR_SQL, [40, 10, 11]],
        [INSERT_TRANSFER_SQL],
        [LINK_PAIR_SQL, [41, 20, 21]],
      ]);
    });

    it.each([
      ['no row', { affectedRows: 0 }],
      ['one row', { affectedRows: 1 }],
      ['an unreported count', undefined],
    ])('throws, linking nothing further, when the update touches %s', async (_label, result) => {
      const runner = fakeQueryRunner();
      runner.query.mockImplementation(async (sql: string) => {
        if (sql === QUALIFYING_PAYMENTS_SQL) {
          return [
            { payment_id: 1, payment_transaction_id: 10, withdrawal_transaction_id: 11 },
            { payment_id: 2, payment_transaction_id: 20, withdrawal_transaction_id: 21 },
          ];
        }

        return sql === INSERT_TRANSFER_SQL ? { insertId: 40 } : result;
      });

      await expect(migration.up(asQueryRunner(runner))).rejects.toThrow('Bill payment 1: expected to link 2 transaction rows');
      expect(runner.query).toHaveBeenCalledTimes(3);
    });

    it('writes nothing when no payment qualifies', async () => {
      const runner = fakeQueryRunner();
      runner.query.mockImplementation(async () => []);

      await migration.up(asQueryRunner(runner));

      expect(runner.query).toHaveBeenCalledTimes(1);
    });
  });

  describe('down', () => {
    it('unlinks the bill pairs, then deletes their transfer rows', async () => {
      const runner = fakeQueryRunner();
      runner.query.mockImplementation(async (sql: string) => (sql === BILL_TRANSFERS_SQL ? [{ transfer_id: 4 }, { transfer_id: 9 }] : undefined));

      await migration.down(asQueryRunner(runner));

      expect(runner.query.mock.calls.map(([sql]) => sql)).toEqual([
        BILL_TRANSFERS_SQL,
        'UPDATE `bank_transactions` SET `transfer_id` = NULL WHERE `transfer_id` IN (4, 9)',
        'DELETE FROM `bank_transfers` WHERE `id` IN (4, 9)',
      ]);
    });

    it('does nothing when there are no bill pairs', async () => {
      const runner = fakeQueryRunner();
      runner.query.mockImplementation(async () => []);

      await migration.down(asQueryRunner(runner));

      expect(runner.query).toHaveBeenCalledTimes(1);
    });
  });
});
