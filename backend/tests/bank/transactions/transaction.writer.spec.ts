import { AccountTypeRegistry } from '../../../src/bank/account-types/account-type.registry.js';
import { RegularAccountHandler } from '../../../src/bank/account-types/regular-account.handler.js';
import { BillPayment } from '../../../src/bank/entities/bill-payment.entity.js';
import type { Transaction } from '../../../src/bank/entities/transaction.entity.js';
import { PERSONAL } from '../../support/bank/account.js';
import { BillLinkQuery } from '../../support/bank/in-memory/in-memory-bill-link.query.js';
import { PaymentGeneratedQuery } from '../../support/bank/in-memory/in-memory-payment-generated.query.js';
import { TransferCounterpartQuery } from '../../support/bank/in-memory/in-memory-transfer-counterpart.query.js';
import { buildReconciliationServices } from '../../support/bank/reconciliations/build-reconciliation-services.js';
import { buildTransactionWriters } from '../../support/bank/transactions/build-transaction-writers.js';

async function setup() {
  const context = buildReconciliationServices();
  const { repos, manager, query } = context;
  const source = await context.seedAccount({ name: 'Checking' });
  const destination = await context.seedAccount({ name: 'Savings', type: 'investment' });
  const own = await context.seedTransaction(source.id, '2026-01-10', -500n);
  const other = await context.seedTransaction(destination.id, '2026-01-10', 500n);
  const counterpartQuery = new TransferCounterpartQuery(repos.transactions, repos.accounts, repos.reconciliations);
  const lookup = jest.spyOn(counterpartQuery, 'counterparts');
  const billLinks = new BillLinkQuery(repos.billPayments, repos.accounts, repos.bills);
  const billLookup = jest.spyOn(billLinks, 'links');
  const { writer, pairWriter } = buildTransactionWriters({ manager } as never, {
    paymentGenerated: new PaymentGeneratedQuery(repos.billPayments, repos.accounts),
    reconciliationQuery: query,
    registry: new AccountTypeRegistry([new RegularAccountHandler(), Object.assign(new RegularAccountHandler(), { type: 'investment' })]),
    counterpartQuery,
    billLinks,
  });
  const link = (...rows: Transaction[]): void => {
    rows.forEach((row) => Object.assign(repos.transactions.rows.find((stored) => stored.id === row.id) as Transaction, { transferId: 8 }));
  };

  return { ...context, writer, pairWriter, lookup, billLookup, source, destination, own, other, link };
}

describe('TransactionWriter#update transfer link', () => {
  it('answers a linked row with its counterpart, looked up as a batch of one inside the DB transaction', async () => {
    const { writer, lookup, manager, source, destination, own, other, link } = await setup();
    link(own, other);

    const response = await writer.update(PERSONAL, source.id, own.id, { description: 'Tea' });

    expect(response.transfer).toEqual({
      id: 8,
      schedule_id: null,
      counterpart: {
        transaction_id: other.id,
        account_id: destination.id,
        account_name: 'Savings',
        account_type: 'investment',
        account_archived: false,
        cleared: false,
      },
    });
    expect(lookup).toHaveBeenCalledTimes(1);
    expect(lookup).toHaveBeenCalledWith(PERSONAL, [expect.objectContaining({ id: own.id })], manager);
  });

  it('answers transfer: null for an unlinked row', async () => {
    const { writer, source, own } = await setup();

    await expect(writer.update(PERSONAL, source.id, own.id, { description: 'Tea' })).resolves.toMatchObject({ transfer: null });
  });

  it('answers transfer: null for an orphan leg', async () => {
    const { writer, source, own, link } = await setup();
    link(own);

    await expect(writer.update(PERSONAL, source.id, own.id, { description: 'Tea' })).resolves.toMatchObject({ transfer: null });
  });
});

describe('TransactionWriter#update bill link', () => {
  it('answers a payment-generated row with its link, looked up inside the DB transaction', async () => {
    const { writer, billLookup, manager, repos, seedAccount, source, own } = await setup();
    const loan = await seedAccount({ name: 'Loan', type: 'debt' });
    repos.billPayments.rows.push(Object.assign(new BillPayment(), {
      id: 1, sourceAccountId: loan.id, billId: null, providerBillId: null, dueDate: '2026-01-08', withdrawalTransactionId: own.id,
    }));

    const response = await writer.update(PERSONAL, source.id, own.id, { description: 'Tea' });

    expect(response.bill).toEqual({ kind: 'debt', id: loan.id, description: 'Loan', due_date: '2026-01-08' });
    expect(billLookup).toHaveBeenCalledTimes(1);
    expect(billLookup).toHaveBeenCalledWith(PERSONAL, [own.id], manager);
  });

  it('answers bill: null for an ordinary row, asking for no id', async () => {
    const { writer, billLookup, manager, source, own } = await setup();

    await expect(writer.update(PERSONAL, source.id, own.id, { description: 'Tea' })).resolves.toMatchObject({ bill: null });
    expect(billLookup).toHaveBeenCalledWith(PERSONAL, [], manager);
  });
});

describe('TransactionWriter#delete', () => {
  it('deletes an unlinked row in one transaction, with the same locks and no pair writer', async () => {
    const { writer, pairWriter, manager, lockOrder, repos, source, own, other } = await setup();
    const transaction = jest.spyOn(manager, 'transaction');
    const delegate = jest.spyOn(pairWriter, 'delete');

    await writer.delete(PERSONAL, source.id, own.id);

    expect(transaction).toHaveBeenCalledTimes(1);
    expect(lockOrder).toEqual(['Account', 'Transaction']);
    expect(delegate).not.toHaveBeenCalled();
    expect(repos.transactions.rows.map((row) => row.id)).toEqual([other.id]);
  });

  it('rolls back a linked row without writing, then hands it to the pair writer once', async () => {
    const { writer, pairWriter, manager, repos, source, own, other, link } = await setup();
    link(own, other);
    const remove = jest.spyOn(repos.transactions, 'delete');
    const outcomes: string[] = [];
    const run = manager.transaction;
    jest.spyOn(manager, 'transaction').mockImplementation((work) => run(work).catch((error: Error) => {
      outcomes.push(error.constructor.name);
      throw error;
    }) as never);
    const delegate = jest.spyOn(pairWriter, 'delete').mockResolvedValue();

    await writer.delete(PERSONAL, source.id, own.id);

    expect(outcomes).toEqual(['LinkedRowDetected']);
    expect(remove).not.toHaveBeenCalled();
    expect(delegate).toHaveBeenCalledTimes(1);
    expect(delegate).toHaveBeenCalledWith(PERSONAL, source.id, own.id);
  });

  it('passes the pair writer failure through', async () => {
    const { writer, pairWriter, source, own, other, link } = await setup();
    link(own, other);
    jest.spyOn(pairWriter, 'delete').mockRejectedValue(new Error('boom'));

    await expect(writer.delete(PERSONAL, source.id, own.id)).rejects.toThrow('boom');
  });
});
