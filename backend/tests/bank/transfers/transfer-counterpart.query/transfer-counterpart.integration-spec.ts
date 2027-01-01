import type { DataSource, Repository } from 'typeorm';
import { ownerColumns } from '../../../../src/bank/account-fields.js';
import { Account } from '../../../../src/bank/entities/account.entity.js';
import { Reconciliation } from '../../../../src/bank/entities/reconciliation.entity.js';
import { Transaction } from '../../../../src/bank/entities/transaction.entity.js';
import { Transfer } from '../../../../src/bank/entities/transfer.entity.js';
import { TransferCounterpartQuery } from '../../../../src/bank/transfers/transfer-counterpart.query.js';
import type { OwnerScope } from '../../../../src/core/owner/owner-context.js';
import { createTestDataSource, resetDatabase } from '../../../support/database/integration/test-data-source.js';

const ALICE: OwnerScope = { kind: 'user', userId: 1 };
const ALICE_ORG: OwnerScope = { kind: 'organization', organizationId: 1 };
const BOB_ORG: OwnerScope = { kind: 'organization', organizationId: 2 };

describe('transfer counterpart lookup (MySQL)', () => {
  let ds: DataSource;
  let accounts: Repository<Account>;
  let reconciliations: Repository<Reconciliation>;
  let transactions: Repository<Transaction>;
  let transfers: Repository<Transfer>;
  let query: TransferCounterpartQuery;

  async function insertAccount(owner: OwnerScope, fields: Partial<Account> = {}): Promise<Account> {
    return accounts.save(accounts.create({
      ...ownerColumns(owner),
      type: 'regular',
      name: `Account ${Math.random()}`,
      currency: 'BRL',
      openingDate: '2026-01-01',
      openingBalance: 0n,
      archivedAt: null,
      ...fields,
    }));
  }

  async function insertStatement(accountId: number, reconciledAt: Date | null): Promise<number> {
    const saved = await reconciliations.save(reconciliations.create({
      accountId, statementDate: '2026-01-31', statementBalance: 0n, reconciledAt,
    }));
    return saved.id;
  }

  async function insertTransfer(): Promise<number> {
    return (await transfers.save(transfers.create({}))).id;
  }

  async function insertLeg(accountId: number, transferId: number, reconciliationId: number | null = null): Promise<Transaction> {
    return transactions.save(transactions.create({
      accountId, date: '2026-01-12', amount: -1n, description: 'T', sentToAccountantAt: null, transferId, reconciliationId,
    }));
  }

  beforeAll(async () => {
    ds = await createTestDataSource();
    accounts = ds.getRepository(Account);
    reconciliations = ds.getRepository(Reconciliation);
    transactions = ds.getRepository(Transaction);
    transfers = ds.getRepository(Transfer);
    query = new TransferCounterpartQuery(transactions);
  });

  beforeEach(async () => {
    await resetDatabase(ds);
    await ds.runMigrations();
  });

  afterAll(async () => {
    await ds.destroy();
  });

  it('pairs both legs with the counterpart account fields', async () => {
    const checking = await insertAccount(ALICE, { name: 'Checking' });
    const savings = await insertAccount(ALICE, { name: 'Savings', type: 'investment' });
    const id = await insertTransfer();
    const out = await insertLeg(checking.id, id);
    const into = await insertLeg(savings.id, id);

    const result = await query.counterparts(ALICE, [out, into]);

    expect(result.get(out.id)).toEqual({
      id,
      schedule_id: null,
      counterpart: {
        transaction_id: into.id, account_id: savings.id, account_name: 'Savings', account_type: 'investment',
        account_archived: false, cleared: false,
      },
    });
    expect(result.get(into.id)?.counterpart).toMatchObject({ transaction_id: out.id, account_name: 'Checking' });
  });

  it('reads the schedule that generated a pair, without duplicating its legs', async () => {
    const source = await insertAccount(ALICE);
    const destination = await insertAccount(ALICE);
    const id = await insertTransfer();
    const out = await insertLeg(source.id, id);
    const into = await insertLeg(destination.id, id);
    const { insertId: scheduleId }: { insertId: number } = await ds.query(
      `INSERT INTO bank_transfer_schedules
       (source_account_id, destination_account_id, amount, currency, frequency, due_day, starts_on, eligible_from, status)
       VALUES (?, ?, 1, 'BRL', 'monthly', 12, '2026-01-01', '2026-01-01', 'active')`,
      [source.id, destination.id],
    );
    await ds.query(
      `INSERT INTO bank_transfer_occurrences (schedule_id, nominal_date, period_key, effective_date, state, transfer_id)
       VALUES (?, '2026-01-12', '2026-01', '2026-01-12', 'generated', ?)`,
      [scheduleId, id],
    );

    const result = await query.counterparts(ALICE, [out, into]);

    expect(result.get(out.id)?.schedule_id).toBe(scheduleId);
    expect(result.get(into.id)?.schedule_id).toBe(scheduleId);
  });

  it('answers null for an orphan leg', async () => {
    const account = await insertAccount(ALICE);
    const orphan = await insertLeg(account.id, await insertTransfer());

    await expect(query.counterparts(ALICE, [orphan])).resolves.toEqual(new Map([[orphan.id, null]]));
  });

  it.each([
    ['a finished statement', new Date('2026-02-01T00:00:00Z'), true],
    ['an open statement', null, false],
  ])('derives cleared from %s of the counterpart', async (_label, reconciledAt, cleared) => {
    const source = await insertAccount(ALICE);
    const destination = await insertAccount(ALICE);
    const id = await insertTransfer();
    const out = await insertLeg(source.id, id);
    await insertLeg(destination.id, id, await insertStatement(destination.id, reconciledAt));

    const result = await query.counterparts(ALICE, [out]);

    expect(result.get(out.id)?.counterpart.cleared).toBe(cleared);
  });

  it('reports an archived counterpart, resolving several transfers at once', async () => {
    const source = await insertAccount(ALICE_ORG);
    const archived = await insertAccount(ALICE_ORG, { archivedAt: new Date() });
    const active = await insertAccount(ALICE_ORG);
    const first = await insertTransfer();
    const second = await insertTransfer();
    const one = await insertLeg(source.id, first);
    const two = await insertLeg(source.id, second);
    await insertLeg(archived.id, first);
    await insertLeg(active.id, second);

    const result = await query.counterparts(ALICE_ORG, [one, two]);

    expect(result.get(one.id)?.counterpart.account_archived).toBe(true);
    expect(result.get(two.id)?.counterpart.account_archived).toBe(false);
  });

  it("never reads another owner's leg", async () => {
    const own = await insertAccount(ALICE_ORG);
    const id = await insertTransfer();
    const mine = await insertLeg(own.id, id);
    await insertLeg((await insertAccount(BOB_ORG)).id, id);

    await expect(query.counterparts(ALICE_ORG, [mine])).resolves.toEqual(new Map([[mine.id, null]]));
  });
});
