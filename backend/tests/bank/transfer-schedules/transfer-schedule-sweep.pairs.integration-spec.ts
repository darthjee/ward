import { AccountTypeRegistry } from '../../../src/bank/account-types/account-type.registry.js';
import { RegularAccountHandler } from '../../../src/bank/account-types/regular-account.handler.js';
import { CategoryService } from '../../../src/bank/categories/category.service.js';
import { BillPayment } from '../../../src/bank/entities/bill-payment.entity.js';
import { Category } from '../../../src/bank/entities/category.entity.js';
import { Reconciliation } from '../../../src/bank/entities/reconciliation.entity.js';
import type { Transaction } from '../../../src/bank/entities/transaction.entity.js';
import { ReconciliationQuery } from '../../../src/bank/reconciliations/reconciliation.query.js';
import { BillLinkQuery } from '../../../src/bank/transactions/bill-link.query.js';
import { PaymentGeneratedQuery } from '../../../src/bank/transactions/payment-generated.query.js';
import { TransactionService } from '../../../src/bank/transactions/transaction.service.js';
import { TransactionWriter } from '../../../src/bank/transactions/transaction.writer.js';
import { CounterpartTransactionResolver } from '../../../src/bank/transfer-links/counterpart-transaction.resolver.js';
import { TransferLinkWriter } from '../../../src/bank/transfer-links/transfer-link.writer.js';
import { TransferCounterpartQuery } from '../../../src/bank/transfers/transfer-counterpart.query.js';
import { TransferPairWriter } from '../../../src/bank/transfers/transfer-pair.writer.js';
import { sweepDatabase, type SweepDatabase } from '../../support/bank/transfer-schedules/sweep-database.js';
import { insertReconciliation } from '../../support/database/integration/bank-seed.js';
import { useMigratedDataSource } from '../../support/database/integration/migrated-data-source.js';

const ALICE = { kind: 'user', userId: 1 } as const;

describe('generated transfer pairs (MySQL)', () => {
  const dataSource = useMigratedDataSource();
  let db: SweepDatabase;
  let service: TransactionService;
  let links: TransferLinkWriter;

  beforeEach(() => {
    db = sweepDatabase(dataSource());
    const { transactions, accounts } = db;
    const billPayments = db.ds.getRepository(BillPayment);
    const registry = new AccountTypeRegistry([new RegularAccountHandler()]);
    const paymentGenerated = new PaymentGeneratedQuery(billPayments);
    const query = new ReconciliationQuery(db.ds.getRepository(Reconciliation), transactions);
    const counterpart = new TransferCounterpartQuery(transactions);
    const billLinks = new BillLinkQuery(billPayments);
    const pairWriter = new TransferPairWriter(transactions, paymentGenerated, query, registry, counterpart, billLinks);
    const writer = new TransactionWriter(transactions, paymentGenerated, query, registry, counterpart, billLinks, pairWriter);
    const owned = { findOwned: async (_owner: unknown, id: number) => accounts.findOneByOrFail({ id, userId: 1 }) };

    service = new TransactionService(transactions, owned as never, registry, {} as never, writer, counterpart, pairWriter,
      paymentGenerated, new CategoryService(db.ds.getRepository(Category), transactions), billLinks);
    links = new TransferLinkWriter(transactions, new CounterpartTransactionResolver(transactions), paymentGenerated, query, counterpart);
  });

  async function generate(): Promise<{ scheduleId: number; source: Transaction; destination: Transaction }> {
    const { schedule } = await db.seed();
    await db.sweep();
    const [source, destination] = await db.transactions.find({ order: { amount: 'ASC' } });

    return { scheduleId: schedule.id, source: source!, destination: destination! };
  }

  const sweepAgain = async (scheduleId: number) => {
    await db.unmark(scheduleId);
    return db.sweep();
  };
  const amounts = async () => (await db.transactions.find({ order: { amount: 'ASC' } })).map(({ amount }) => amount);

  it('mirrors an edit of one side', async () => {
    const { scheduleId, source } = await generate();

    await service.update(ALICE, source.accountId, source.id, { amount: '-200.00' });

    expect(await amounts()).toEqual([-20000n, 20000n]);
    await expect(sweepAgain(scheduleId)).resolves.toMatchObject({ generated: 0 });
    expect(await db.ledger()).toEqual([1, 2, 1]);
  });

  it('deletes both sides and never generates the period again', async () => {
    const { scheduleId, destination } = await generate();

    await service.delete(ALICE, destination.accountId, destination.id);

    await expect(sweepAgain(scheduleId)).resolves.toMatchObject({ generated: 0 });
    expect(await db.ledger()).toEqual([0, 0, 1]);
    expect(await db.rows()).toMatchObject([{ state: 'generated', transferId: null }]);
  });

  it('unlinks into two plain rows and never generates the period again', async () => {
    const { scheduleId, source } = await generate();

    await links.unlink(ALICE, source.accountId, source.id);

    await expect(sweepAgain(scheduleId)).resolves.toMatchObject({ generated: 0 });
    expect(await db.ledger()).toEqual([0, 2, 1]);
    expect(await db.rows()).toMatchObject([{ state: 'generated', transferId: null }]);
  });

  it('refuses a mirrored edit or delete over a cleared counterpart', async () => {
    const { source, destination } = await generate();
    const statement = await insertReconciliation(db.ds, destination.accountId, true);
    await db.transactions.update({ id: destination.id }, { reconciliationId: statement });

    await expect(service.update(ALICE, source.accountId, source.id, { amount: '-200.00' }))
      .rejects.toMatchObject({ status: 409, response: { code: 'TRANSFER_COUNTERPART_CLEARED' } });
    await expect(service.delete(ALICE, source.accountId, source.id)).rejects.toMatchObject({ status: 409 });
    await expect(service.delete(ALICE, destination.accountId, destination.id)).rejects.toMatchObject({ status: 409 });
    expect(await amounts()).toEqual([-15000n, 15000n]);
  });
});
