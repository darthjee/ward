import { AccountTypeRegistry } from '../account-types/account-type.registry.js';
import { RegularAccountHandler } from '../account-types/regular-account.handler.js';
import type { Transaction } from '../entities/transaction.entity.js';
import { TransactionWriter } from '../transaction.writer.js';
import { PERSONAL } from './account.test-support.js';
import { buildReconciliationServices } from './support/build-reconciliation-services.js';
import { PaymentGeneratedQuery } from './support/in-memory-payment-generated.query.js';
import { TransferCounterpartQuery } from './support/in-memory-transfer-counterpart.query.js';

async function setup() {
  const context = buildReconciliationServices();
  const { repos, manager, query } = context;
  const source = await context.seedAccount({ name: 'Checking' });
  const destination = await context.seedAccount({ name: 'Savings', type: 'investment' });
  const own = await context.seedTransaction(source.id, '2026-01-10', -500n);
  const other = await context.seedTransaction(destination.id, '2026-01-10', 500n);
  const counterpartQuery = new TransferCounterpartQuery(repos.transactions, repos.accounts, repos.reconciliations);
  const lookup = jest.spyOn(counterpartQuery, 'counterparts');
  const writer = new TransactionWriter(
    { manager } as never,
    new PaymentGeneratedQuery(repos.billPayments, repos.accounts) as never,
    query as never,
    new AccountTypeRegistry([new RegularAccountHandler(), Object.assign(new RegularAccountHandler(), { type: 'investment' })]),
    counterpartQuery as never,
  );
  const link = (...rows: Transaction[]): void => {
    rows.forEach((row) => Object.assign(repos.transactions.rows.find((stored) => stored.id === row.id) as Transaction, { transferId: 8 }));
  };

  return { ...context, writer, lookup, source, destination, own, other, link };
}

describe('TransactionWriter#update transfer link', () => {
  it('answers a linked row with its counterpart, looked up as a batch of one inside the DB transaction', async () => {
    const { writer, lookup, manager, source, destination, own, other, link } = await setup();
    link(own, other);

    const response = await writer.update(PERSONAL, source.id, own.id, { description: 'Tea' });

    expect(response.transfer).toEqual({
      id: 8,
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
