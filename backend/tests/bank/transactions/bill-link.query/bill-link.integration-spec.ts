import type { DataSource, Repository } from 'typeorm';
import { BillPayment } from '../../../../src/bank/entities/bill-payment.entity.js';
import { BillLinkQuery } from '../../../../src/bank/transactions/bill-link.query.js';
import type { OwnerScope } from '../../../../src/core/owner/owner-context.js';
import { BILLS, insertAccount, insertBill, insertPayment } from '../../../support/database/integration/bank-seed.js';
import { createTestDataSource, resetDatabase } from '../../../support/database/integration/test-data-source.js';

const ALICE: OwnerScope = { kind: 'user', userId: 1 };
const ALICE_ORG: OwnerScope = { kind: 'organization', organizationId: 1 };
const BOB_ORG: OwnerScope = { kind: 'organization', organizationId: 2 };
const REFS = ['payment_transaction_id', 'withdrawal_transaction_id', 'charge_transaction_id'] as const;

describe('bill link lookup (MySQL)', () => {
  let ds: DataSource;
  let payments: Repository<BillPayment>;
  let query: BillLinkQuery;

  async function account(owner: OwnerScope, type: string, name = `${type} ${Math.random()}`): Promise<number> {
    const id = await insertAccount(ds, owner.kind === 'user' ? { userId: owner.userId } : { organizationId: owner.organizationId }, name);
    await ds.query('UPDATE bank_accounts SET type = ? WHERE id = ?', [type, id]);

    return id;
  }

  async function transaction(accountId: number): Promise<number> {
    const result: { insertId: number } = await ds.query(
      'INSERT INTO bank_transactions (account_id, date, amount, description) VALUES (?, \'2026-01-12\', -1, \'T\')',
      [accountId],
    );

    return result.insertId;
  }

  async function recurringBill(providerId: number, description: string): Promise<number> {
    const result: { insertId: number } = await ds.query(
      `INSERT INTO ${BILLS} (provider_account_id, kind, description, due_day, bills_from) VALUES (?, 'recurring', ?, 5, '2026-01-01')`,
      [providerId, description],
    );

    return result.insertId;
  }

  const paid = (fields: Record<string, unknown>): Promise<number> => insertPayment(ds, { status: 'paid', ...fields });

  beforeAll(async () => {
    ds = await createTestDataSource();
    payments = ds.getRepository(BillPayment);
    query = new BillLinkQuery(payments);
  });

  beforeEach(async () => {
    await resetDatabase(ds);
    await ds.runMigrations();
  });

  afterAll(async () => {
    await ds.destroy();
  });

  it.each(REFS)('resolves a recurring bill referenced by %s', async (column) => {
    const provider = await account(ALICE, 'provider_expense');
    const bill = await recurringBill(provider, 'Internet');
    const id = await transaction(provider);
    await paid({ source_account_id: provider, provider_bill_id: bill, due_date: '2026-11-08', [column]: id });

    await expect(query.links(ALICE, [id])).resolves.toEqual(new Map([
      [id, { kind: 'provider_bill', id: bill, description: 'Internet', due_date: '2026-11-08' }],
    ]));
  });

  it('resolves one-off and debt payments, the withdrawal living on the paying account, and no card statement', async () => {
    const checking = await account(ALICE, 'regular');
    const provider = await account(ALICE, 'provider_expense');
    const loan = await account(ALICE, 'debt', 'Loan');
    const visa = await account(ALICE, 'credit_card');
    const bill = await insertBill(ds, provider);
    const [oneOff, debt, card, plain] = [
      await transaction(checking), await transaction(checking), await transaction(checking), await transaction(checking),
    ];
    await paid({ source_account_id: provider, bill_id: bill, paying_account_id: checking, withdrawal_transaction_id: oneOff });
    await paid({ source_account_id: loan, paying_account_id: checking, withdrawal_transaction_id: debt });
    await paid({ source_account_id: visa, paying_account_id: checking, withdrawal_transaction_id: card });

    await expect(query.links(ALICE, [oneOff, debt, card, plain])).resolves.toEqual(new Map<number, unknown>([
      [oneOff, { kind: 'bill', id: bill, description: 'Tax', due_date: '2026-03-10' }],
      [debt, { kind: 'debt', id: loan, description: 'Loan', due_date: '2026-03-10' }],
      [card, null],
      [plain, null],
    ]));
  });

  it('ignores a payment whose source account belongs to another owner or context', async () => {
    const id = await transaction(await account(ALICE_ORG, 'regular'));
    await paid({ source_account_id: await account(BOB_ORG, 'debt'), payment_transaction_id: id });
    await paid({ source_account_id: await account(ALICE, 'debt', 'Mine'), withdrawal_transaction_id: id });

    await expect(query.links(ALICE_ORG, [id])).resolves.toEqual(new Map([[id, null]]));
    await expect(query.links(ALICE, [id])).resolves.toEqual(new Map([[id, expect.objectContaining({ description: 'Mine' })]]));
  });

  it('never exposes the ProviderBill of another account', async () => {
    const source = await account(ALICE, 'provider_expense');
    const foreign = await account(BOB_ORG, 'provider_expense');
    const [recurring, oneOff] = [await transaction(source), await transaction(source)];
    await paid({ source_account_id: source, provider_bill_id: await recurringBill(foreign, 'Secret'), payment_transaction_id: recurring });
    await paid({ source_account_id: source, bill_id: await insertBill(ds, foreign), payment_transaction_id: oneOff });

    await expect(query.links(ALICE, [recurring, oneOff])).resolves.toEqual(new Map([[recurring, null], [oneOff, null]]));
  });

  it('answers a page of ids with one query, reading descriptions live', async () => {
    const loan = await account(ALICE, 'debt', 'Loan');
    const ids: number[] = [];

    for (let day = 1; day <= 5; day++) {
      const id = await transaction(loan);
      ids.push(id);
      await paid({ source_account_id: loan, due_date: `2026-01-0${day}`, payment_transaction_id: id });
    }

    await ds.query('UPDATE bank_accounts SET name = ? WHERE id = ?', ['Renamed', loan]);
    const spy = jest.spyOn(payments, 'query');

    const links = await query.links(ALICE, ids);

    expect(spy).toHaveBeenCalledTimes(1);
    expect(ids.map((id) => links.get(id)?.due_date)).toEqual(['2026-01-01', '2026-01-02', '2026-01-03', '2026-01-04', '2026-01-05']);
    expect(ids.every((id) => links.get(id)?.description === 'Renamed')).toBe(true);
    spy.mockRestore();
  });
});
