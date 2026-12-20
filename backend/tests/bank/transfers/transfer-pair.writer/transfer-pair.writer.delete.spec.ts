import { NotFoundException } from '@nestjs/common';
import { BillPayment } from '../../../../src/bank/entities/bill-payment.entity.js';
import type { Transaction } from '../../../../src/bank/entities/transaction.entity.js';
import { ErrorCodes } from '../../../../src/core/http/error-codes.js';
import { mysqlError } from '../../../support/bank/in-memory/in-memory-where.js';
import { buildTransferPair, type TransferPair } from '../../../support/bank/transfers/build-transfer-pair.js';
import { archive, codeOf, generate, reconcile, type SideName } from '../../../support/bank/transfers/transfer-pair.helpers.js';

// `TransferPairWriter.delete`. `update` lives in `transfer-pair.writer.spec.ts` and
// `transfer-pair.writer.update-concurrency.spec.ts`.

describe('TransferPairWriter.delete', () => {
  const remove = (pair: TransferPair, side: SideName) => pair.pairWriter.delete(pair.owner, pair[side].accountId, pair[side].id);

  const expectUntouched = (pair: TransferPair): void => {
    expect(pair.repos.transactions.rows).toHaveLength(2);
    expect(pair.repos.transfers.rows).toHaveLength(1);
  };

  it.each<SideName>(['source', 'destination'])('removes both transactions, then the transfer row, from the %s side', async (side) => {
    const pair = await buildTransferPair();
    const transactions = jest.spyOn(pair.repos.transactions, 'delete');
    const transfers = jest.spyOn(pair.repos.transfers, 'delete');

    await remove(pair, side);

    expect(pair.repos.transactions.rows).toEqual([]);
    expect(pair.repos.transfers.rows).toEqual([]);
    expect(transactions).toHaveBeenCalledTimes(1);
    expect(transfers).toHaveBeenCalledWith({ id: pair.transfer.id });
    expect(transactions.mock.invocationCallOrder[0]).toBeLessThan(transfers.mock.invocationCallOrder[0] as number);
  });

  it('is reached through the single-row writer', async () => {
    const pair = await buildTransferPair();

    await pair.writer.delete(pair.owner, pair.savings.id, pair.destination.id);

    expect(pair.repos.transactions.rows).toEqual([]);
    expect(pair.repos.transfers.rows).toEqual([]);
  });

  it.each<[string, SideName[], string]>([
    ['the addressed side is cleared', ['source'], ErrorCodes.TRANSACTION_CLEARED],
    ['the counterpart is cleared', ['destination'], ErrorCodes.TRANSFER_COUNTERPART_CLEARED],
    ['both sides are cleared', ['source', 'destination'], ErrorCodes.TRANSACTION_CLEARED],
  ])('refuses when %s, deleting nothing', async (_label, sides, code) => {
    const pair = await buildTransferPair();
    for (const side of sides) await reconcile(pair, side, true);

    expect(await codeOf(remove(pair, 'source'))).toBe(code);
    expectUntouched(pair);
  });

  it.each<SideName>(['source', 'destination'])('refuses when the %s account is archived, deleting nothing', async (side) => {
    const pair = await buildTransferPair();
    archive(pair, pair[side].accountId);

    expect(await codeOf(remove(pair, 'source'))).toBe(ErrorCodes.ACCOUNT_ARCHIVED);
    expectUntouched(pair);
  });

  it('deletes open-ticked sides with their ticks', async () => {
    const pair = await buildTransferPair();
    await reconcile(pair, 'source', false);
    await reconcile(pair, 'destination', false);

    await remove(pair, 'source');

    expect(pair.repos.transactions.rows).toEqual([]);
  });

  describe('bill-payment guard under the locks', () => {
    it.each<SideName>(['source', 'destination'])('refuses with BILL_PAYMENT_TRANSACTION when the %s row is payment-generated, deleting nothing', async (side) => {
      const pair = await buildTransferPair();
      generate(pair);
      Object.assign(pair.repos.billPayments.rows[0] as BillPayment, side === 'source'
        ? { paymentTransactionId: pair.source.id }
        : { paymentTransactionId: pair.destination.id });

      expect(await codeOf(remove(pair, 'source'))).toBe(ErrorCodes.BILL_PAYMENT_TRANSACTION);
      expectUntouched(pair);
    });

    it('is reached through the single-row writer', async () => {
      const pair = await buildTransferPair();
      generate(pair);

      expect(await codeOf(pair.writer.delete(pair.owner, pair.checking.id, pair.source.id))).toBe(ErrorCodes.BILL_PAYMENT_TRANSACTION);
      expectUntouched(pair);
    });

    it('re-checks after the locks, catching a payment linked after an unlocked pre-read', async () => {
      const pair = await buildTransferPair();
      const delete_ = jest.spyOn(pair.repos.transactions, 'delete');
      pair.manager.transaction.mockImplementationOnce(async (work) => {
        generate(pair);

        return work(pair.manager);
      });

      expect(await codeOf(remove(pair, 'source'))).toBe(ErrorCodes.BILL_PAYMENT_TRANSACTION);
      expect(delete_).not.toHaveBeenCalled();
      expectUntouched(pair);
    });

    it('wins over the cleared check', async () => {
      const pair = await buildTransferPair();
      generate(pair);
      await reconcile(pair, 'source', true);

      expect(await codeOf(remove(pair, 'source'))).toBe(ErrorCodes.BILL_PAYMENT_TRANSACTION);
    });

    it('leaves a manual transfer deletable', async () => {
      const pair = await buildTransferPair();
      pair.repos.billPayments.rows.push(
        Object.assign(new BillPayment(), { id: 1, sourceAccountId: pair.checking.id, chargeTransactionId: 999 }),
      );

      await remove(pair, 'source');

      expect(pair.repos.transactions.rows).toEqual([]);
    });
  });

  it('answers 404 when the transfer row is gone, deleting nothing', async () => {
    const pair = await buildTransferPair();
    pair.repos.transfers.rows.length = 0;

    await expect(remove(pair, 'source')).rejects.toThrow(NotFoundException);
    expect(pair.repos.transactions.rows).toHaveLength(2);
  });

  it.each<[string, (pair: TransferPair) => void]>([
    ['the addressed row is gone', (pair) => pair.repos.transactions.rows.splice(0, 1)],
    ['the counterpart is gone', (pair) => pair.repos.transactions.rows.splice(1, 1)],
    ['the row was unlinked meanwhile', (pair) => Object.assign(pair.stored(pair.source.id) as Transaction, { transferId: null })],
  ])('answers 404 when %s', async (_label, change) => {
    const pair = await buildTransferPair();
    change(pair);

    await expect(remove(pair, 'source')).rejects.toThrow(NotFoundException);
    expect(pair.repos.transfers.rows).toHaveLength(1);
  });

  it('answers CONCURRENT_UPDATE when the re-read transfer id changed, deleting nothing', async () => {
    const pair = await buildTransferPair();
    const read = pair.repos.transactions.findOneBy;
    // The unlocked pre-read goes through the repository the writer was built with, so only the
    // re-read under the locks (through the transaction's manager) sees the relinked row.
    jest.spyOn(pair.repos.transactions, 'findOneBy').mockImplementation(async (where) => {
      const found = await read(where);

      return found && where.id === pair.source.id ? Object.assign(found, { transferId: 99 }) : found;
    });

    expect(await codeOf(pair.writer.delete(pair.owner, pair.checking.id, pair.source.id))).toBe(ErrorCodes.CONCURRENT_UPDATE);
    expectUntouched(pair);
  });

  it('takes the accounts ascending, no statement, the transfer, then the rows ascending', async () => {
    const pair = await buildTransferPair();
    await pair.seedStatement(pair.savings.id, '2026-01-31', 0n);

    await remove(pair, 'destination');

    expect(pair.locks).toEqual([
      `Account:${pair.checking.id}`,
      `Account:${pair.savings.id}`,
      `Transfer:${pair.transfer.id}`,
      `Transaction:${pair.source.id}`,
      `Transaction:${pair.destination.id}`,
    ]);
  });

  it('answers CONCURRENT_UPDATE when picked as a deadlock victim', async () => {
    const pair = await buildTransferPair();
    pair.manager.transaction.mockRejectedValue(mysqlError('ER_LOCK_DEADLOCK'));

    expect(await codeOf(remove(pair, 'source'))).toBe(ErrorCodes.CONCURRENT_UPDATE);
  });
});
