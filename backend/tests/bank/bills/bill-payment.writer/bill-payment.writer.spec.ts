import { BadRequestException, ConflictException, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import { QueryFailedError } from 'typeorm';
import type { PayOccurrenceDto } from '../../../../src/bank/bills/dto/pay-occurrence.dto.js';
import { paymentCommand } from '../../../../src/bank/bills/payment-body.js';
import { paymentDescription } from '../../../../src/bank/bills/payment-description.js';
import { BillPayment } from '../../../../src/bank/entities/bill-payment.entity.js';
import { PERSONAL } from '../../../support/bank/account.js';
import { fakeDatabase, PAID, TARGET } from '../../../support/bank/bills/bill-payment-writer.fake-database.js';

// The record and lookup paths of `BillPaymentWriter`, on the fake manager of
// `support/bills/bill-payment-writer.fake-database.ts`. The undo under the reconciliation locks lives in
// `bill-payment.writer.undo-locks.spec.ts`.

describe('BillPaymentWriter', () => {
  it('writes the payment, the withdrawal, the charge and the row in one transaction', async () => {
    const { writer, committed } = fakeDatabase();

    const row = await writer.record(PERSONAL, TARGET, PAID);

    expect(committed.map(({ entity, row: written }) => [entity, written.accountId ?? null, written.amount])).toEqual([
      ['transfer', null, undefined],
      ['transaction', 3, 1000n],
      ['transaction', 9, -1000n],
      ['transaction', 3, -1000n],
      ['payment', null, 1000n],
    ]);
    expect(committed.slice(1, 4).every(({ row: written }) =>
      written.date === '2026-01-12' && written.description === 'Loan — 2026-01-10' && written.sentToAccountantAt === null)).toBe(true);
    expect(row).toMatchObject({ status: 'paid', paymentTransactionId: 101, withdrawalTransactionId: 102, chargeTransactionId: 103 });
  });

  it('links the payment and the withdrawal to one transfer row and leaves the charge unlinked', async () => {
    const { writer, committed } = fakeDatabase();

    await writer.record(PERSONAL, TARGET, PAID);

    const transfers = committed.filter(({ entity }) => entity === 'transfer');
    const [payment, withdrawal, charge] = committed.filter(({ entity }) => entity === 'transaction').map(({ row }) => row);
    expect(transfers).toHaveLength(1);
    expect(payment.transferId).toBe(transfers[0].row.id);
    expect(withdrawal.transferId).toBe(transfers[0].row.id);
    expect(charge.transferId).toBeNull();
  });

  it('writes no charge row to link when record_charge is false', async () => {
    const { writer, committed } = fakeDatabase();

    await writer.record(PERSONAL, TARGET, { ...PAID, recordCharge: false });

    const transactions = committed.filter(({ entity }) => entity === 'transaction').map(({ row }) => row);
    expect(transactions).toHaveLength(2);
    expect(transactions.every(({ transferId }) => transferId === committed[0].row.id)).toBe(true);
  });

  it('creates no transfer row for a skip', async () => {
    const { writer, committed } = fakeDatabase();

    await writer.record(PERSONAL, TARGET, { status: 'skipped' });

    expect(committed.some(({ entity }) => entity === 'transfer')).toBe(false);
  });

  it('writes the target\'s provider bill id on the row', async () => {
    const { writer } = fakeDatabase();

    const row = await writer.record(PERSONAL, { ...TARGET, providerBillId: 7 }, { status: 'skipped' });

    expect(row).toMatchObject({ billId: null, providerBillId: 7 });
  });

  it('records no charge without record_charge, and only the row for a skip', async () => {
    const paid = fakeDatabase();
    await paid.writer.record(PERSONAL, TARGET, { ...PAID, recordCharge: false });
    expect(paid.committed.map(({ entity }) => entity)).toEqual(['transfer', 'transaction', 'transaction', 'payment']);

    const skipped = fakeDatabase();
    const row = await skipped.writer.record(PERSONAL, TARGET, { status: 'skipped' });
    expect(skipped.committed.map(({ entity }) => entity)).toEqual(['payment']);
    expect(row).toMatchObject({ status: 'skipped', paidOn: null, amount: null, payingAccountId: null });
  });

  it.each([1, 2, 3, 4, 5])('rolls everything back when write #%i fails', async (failOn) => {
    const { writer, committed } = fakeDatabase(failOn);

    await expect(writer.record(PERSONAL, TARGET, PAID)).rejects.toThrow('write failed');

    expect(committed).toEqual([]);
  });

  it('maps a duplicate key raised inside the transaction to 409, saving nothing', async () => {
    const duplicate = new QueryFailedError('INSERT', [], Object.assign(new Error('dup'), { code: 'ER_DUP_ENTRY' }));
    const { writer, committed } = fakeDatabase(4, duplicate);

    await expect(writer.record(PERSONAL, TARGET, PAID)).rejects.toBeInstanceOf(ConflictException);
    expect(committed).toEqual([]);
  });

  it('answers 409 before writing when the occurrence already has a row', async () => {
    const { writer, committed, findOneBy } = fakeDatabase();
    findOneBy.mockResolvedValueOnce(Object.assign(new BillPayment(), { id: 1 }) as never);

    await expect(writer.record(PERSONAL, TARGET, PAID)).rejects.toBeInstanceOf(ConflictException);
    expect(committed).toEqual([]);
  });

  it('re-validates the paying account inside the transaction, through its manager, before any write', async () => {
    const { writer, committed, resolve, findOne } = fakeDatabase();
    resolve.mockRejectedValueOnce(new UnprocessableEntityException('account not found'));

    await expect(writer.record(PERSONAL, TARGET, PAID)).rejects.toBeInstanceOf(UnprocessableEntityException);

    expect(resolve).toHaveBeenCalledWith(PERSONAL, 9, 'BRL', expect.objectContaining({ getRepository: expect.any(Function) }));
    expect(findOne).not.toHaveBeenCalled();
    expect(committed).toEqual([]);
  });

  it('skips the paying-account re-check for a skip', async () => {
    const { writer, resolve } = fakeDatabase();

    await writer.record(PERSONAL, TARGET, { status: 'skipped' });

    expect(resolve).not.toHaveBeenCalled();
  });

  it('locks a one-off bill row FOR UPDATE inside the transaction, and answers 404 when it is gone', async () => {
    const bill = { ...TARGET, billId: 7 };
    const ok = fakeDatabase();
    await ok.writer.record(PERSONAL, bill, PAID);
    expect(ok.findOne).toHaveBeenCalledWith({ where: { id: 7, providerAccountId: 3, kind: 'one_off' }, lock: { mode: 'pessimistic_write' } });

    const gone = fakeDatabase();
    gone.findOne.mockResolvedValueOnce(null);
    await expect(gone.writer.record(PERSONAL, bill, PAID)).rejects.toBeInstanceOf(NotFoundException);
    expect(gone.resolve).not.toHaveBeenCalled();
    expect(gone.committed).toEqual([]);
  });

  it('locks provider (share), then the recurring bill (FOR UPDATE), then the paying account', async () => {
    const { writer, findOne, findProvider, order } = fakeDatabase();

    await writer.record(PERSONAL, { ...TARGET, providerBillId: 7 }, PAID);

    expect(order).toEqual(['provider', 'bill', 'paying']);
    expect(findProvider).toHaveBeenCalledWith({ where: { id: 3 }, lock: { mode: 'pessimistic_read' } });
    expect(findOne).toHaveBeenCalledWith({ where: { id: 7, providerAccountId: 3, kind: 'recurring' }, lock: { mode: 'pessimistic_write' } });
  });

  it('answers 404 when the recurring bill is gone or no longer has the occurrence', async () => {
    const target = { ...TARGET, providerBillId: 7 };
    const gone = fakeDatabase();
    gone.findOne.mockResolvedValueOnce(null);
    await expect(gone.writer.record(PERSONAL, target, PAID)).rejects.toBeInstanceOf(NotFoundException);

    const moved = fakeDatabase();
    await expect(moved.writer.record(PERSONAL, { ...target, nominal: '2026-01-11' }, PAID)).rejects.toBeInstanceOf(NotFoundException);
    expect(moved.committed).toEqual([]);

    const noProvider = fakeDatabase();
    noProvider.findProvider.mockResolvedValueOnce(null);
    await expect(noProvider.writer.record(PERSONAL, target, PAID)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('answers 404 when a one-off bill moved its due date', async () => {
    const { writer } = fakeDatabase();

    await expect(writer.record(PERSONAL, { ...TARGET, billId: 7, nominal: '2026-02-02' }, PAID)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('writes two bills of one provider on the same date with distinct descriptions', async () => {
    const { writer, committed } = fakeDatabase();

    await writer.record(PERSONAL, { ...TARGET, providerBillId: 7, label: 'Plan A' }, PAID);
    await writer.record(PERSONAL, { ...TARGET, providerBillId: 8, label: 'Plan B' }, PAID);

    const descriptions = committed.filter(({ entity, row }) => entity === 'transaction' && row.accountId === 3 && (row.amount as bigint) > 0n).map(({ row }) => row.description);
    expect(descriptions).toEqual(['Plan A — 2026-01-10', 'Plan B — 2026-01-10']);
  });

  it('looks payments up per provider bill, per one-off bill, or per debt occurrence', async () => {
    const { writer, findOneBy } = fakeDatabase();

    await writer.find({ sourceAccountId: 3, billId: null, providerBillId: 7, nominal: '2026-01-10' });
    await writer.find({ sourceAccountId: 3, billId: null, providerBillId: null, nominal: '2026-01-10' });

    expect(findOneBy).toHaveBeenNthCalledWith(1, { providerBillId: 7, dueDate: '2026-01-10' });
    expect(findOneBy).toHaveBeenNthCalledWith(2, expect.objectContaining({ sourceAccountId: 3, dueDate: '2026-01-10' }));
  });

  it('looks a one-off payment up by bill id', async () => {
    const { writer, findOneBy } = fakeDatabase();

    await writer.find({ sourceAccountId: 3, billId: 7, providerBillId: null, nominal: '2026-01-10' });

    expect(findOneBy).toHaveBeenCalledWith({ billId: 7 });
  });

  it('undoes the linked transactions that still exist, then the row, atomically', async () => {
    const payment = Object.assign(new BillPayment(), {
      id: 5, sourceAccountId: 3, status: 'paid', payingAccountId: null, paymentTransactionId: 1, withdrawalTransactionId: null, chargeTransactionId: 3,
    });
    const ok = fakeDatabase();
    await ok.writer.remove(payment);
    expect(ok.committed.map(({ entity }) => entity)).toEqual(['delete-transactions', 'delete-payment']);

    const failing = fakeDatabase(2);
    await expect(failing.writer.remove(payment)).rejects.toThrow('write failed');
    expect(failing.committed).toEqual([]);

    const skip = fakeDatabase();
    await skip.writer.remove(Object.assign(new BillPayment(), {
      id: 6, sourceAccountId: 3, status: 'skipped', paymentTransactionId: null, withdrawalTransactionId: null, chargeTransactionId: null,
    }));
    expect(skip.committed.map(({ entity }) => entity)).toEqual(['delete-payment']);
    expect(skip.reconciliation.lockTransactions).not.toHaveBeenCalled();
  });

  it('rethrows other errors untouched', async () => {
    const { writer } = fakeDatabase(1, new TypeError('boom'));

    await expect(writer.record(PERSONAL, TARGET, PAID)).rejects.toBeInstanceOf(TypeError);
  });
});

describe('paymentCommand', () => {
  const dto = (fields: Partial<PayOccurrenceDto>) => fields as PayOccurrenceDto;

  it('normalises a paid body, defaulting record_charge to true on providers and bills only', () => {
    const body = dto({ status: 'paid', paid_on: '2026-01-12', amount: '10.5', paying_account_id: 9 });

    expect(paymentCommand(body, 'provider_bill', 'BRL')).toEqual({ status: 'paid', paidOn: '2026-01-12', amount: 1050n, payingAccountId: 9, recordCharge: true });
    expect(paymentCommand(body, 'bill', 'BRL')).toMatchObject({ recordCharge: true });
    expect(paymentCommand({ ...body, record_charge: false }, 'bill', 'BRL')).toMatchObject({ recordCharge: false });
    expect(paymentCommand(body, 'debt', 'BRL')).toMatchObject({ recordCharge: false });
  });

  it.each([
    ['record_charge on a debt', dto({ status: 'skipped', record_charge: true }), 'debt'],
    ['a skip with an amount', dto({ status: 'skipped', amount: '1' }), 'provider_bill'],
    ['a paid body without paid_on', dto({ status: 'paid', amount: '1', paying_account_id: 1 }), 'provider_bill'],
    ['a zero amount', dto({ status: 'paid', paid_on: '2026-01-01', amount: '0', paying_account_id: 1 }), 'provider_bill'],
    ['a negative amount', dto({ status: 'paid', paid_on: '2026-01-01', amount: '-1', paying_account_id: 1 }), 'provider_bill'],
  ] as const)('answers 400 for %s', (_label, body, kind) => {
    expect(() => paymentCommand(body, kind, 'BRL')).toThrow(BadRequestException);
  });

  it('accepts a bare skip', () => {
    expect(paymentCommand(dto({ status: 'skipped' }), 'debt', 'BRL')).toEqual({ status: 'skipped' });
  });
});

describe('paymentDescription', () => {
  it('joins the label and the nominal date', () => {
    expect(paymentDescription('Car loan', '2026-01-10')).toBe('Car loan — 2026-01-10');
  });

  it('truncates the label by code points so the whole text fits 255 and keeps the date', () => {
    const description = paymentDescription('😀'.repeat(300), '2026-01-10');

    expect([...description]).toHaveLength(255);
    expect(description.endsWith('😀 — 2026-01-10')).toBe(true);
  });
});
