import { linksOf, resolveBillLink, type BillLinkRow } from '../../../../src/bank/transactions/bill-link.js';
import { BillLinkQuery } from '../../../../src/bank/transactions/bill-link.query.js';

function row(overrides: Partial<BillLinkRow> = {}): BillLinkRow {
  return {
    payment_transaction_id: 1,
    withdrawal_transaction_id: 2,
    charge_transaction_id: 3,
    provider_bill_id: 31,
    bill_id: null,
    due_date: '2026-11-08',
    account_id: 9,
    account_type: 'provider_expense',
    account_name: 'ISP',
    joined_bill_id: 31,
    description: 'Internet',
    ...overrides,
  };
}

function setup(rows: BillLinkRow[]) {
  const repository = { query: jest.fn(async () => rows) };

  return { query: new BillLinkQuery(repository as never), repository };
}

const DEBT = { provider_bill_id: null, account_type: 'debt', account_name: 'Loan', joined_bill_id: null, description: null };

describe('resolveBillLink', () => {
  it('resolves a recurring payment to its provider bill', () => {
    expect(resolveBillLink(row())).toEqual({ kind: 'provider_bill', id: 31, description: 'Internet', due_date: '2026-11-08' });
  });

  it('resolves a one-off payment to its bill', () => {
    expect(resolveBillLink(row({ provider_bill_id: null, bill_id: 31 })))
      .toEqual({ kind: 'bill', id: 31, description: 'Internet', due_date: '2026-11-08' });
  });

  it('resolves a debt payment to the source account', () => {
    expect(resolveBillLink(row(DEBT))).toEqual({ kind: 'debt', id: 9, description: 'Loan', due_date: '2026-11-08' });
  });

  it.each([
    ['a card statement payment', { ...DEBT, account_type: 'credit_card' }],
    ['a recurring bill of another provider account', { joined_bill_id: null, description: null }],
    ['a one-off bill of another provider account', { provider_bill_id: null, bill_id: 31, joined_bill_id: null, description: null }],
    ['a recurring key shape on a debt account', { account_type: 'debt' }],
    ['a one-off key shape on a card account', { provider_bill_id: null, bill_id: 31, account_type: 'credit_card' }],
    ['a debt key shape on a provider account', { ...DEBT, account_type: 'provider_expense' }],
  ])('resolves %s to null', (_label, overrides) => {
    expect(resolveBillLink(row(overrides))).toBeNull();
  });

  it('reads numeric strings as numbers', () => {
    expect(resolveBillLink(row({ provider_bill_id: '31', joined_bill_id: '31' }))?.id).toBe(31);
    expect(resolveBillLink(row({ ...DEBT, account_id: '9' }))?.id).toBe(9);
  });
});

describe('linksOf', () => {
  it('maps the three reference columns of a row to the same link', () => {
    const links = linksOf([1, 2, 3], [row()]);

    expect([...links.keys()]).toEqual([1, 2, 3]);
    expect(links.get(2)).toEqual(links.get(1));
    expect(links.get(3)).toEqual(links.get(1));
    expect(links.get(1)?.kind).toBe('provider_bill');
  });

  it('lets the lowest BillPayment id win, even when it resolves to null', () => {
    const card = row({ ...DEBT, account_type: 'credit_card', withdrawal_transaction_id: null, charge_transaction_id: null });

    expect(linksOf([1], [card, row()]).get(1)).toBeNull();
    expect(linksOf([1], [row(), card]).get(1)?.kind).toBe('provider_bill');
  });

  it('answers null for an unreferenced id', () => {
    expect(linksOf([99], [row({ charge_transaction_id: null })])).toEqual(new Map([[99, null]]));
  });
});

describe('BillLinkQuery', () => {
  const ORG = { kind: 'organization', organizationId: 4 } as const;

  it('runs no query for empty ids', async () => {
    const { query, repository } = setup([]);

    await expect(query.links(ORG, [])).resolves.toEqual(new Map());
    expect(repository.query).not.toHaveBeenCalled();
  });

  it('runs exactly one owner-scoped query for many ids', async () => {
    const { query, repository } = setup([row()]);

    const links = await query.links(ORG, [1, 2, 50]);

    expect(links.get(1)?.id).toBe(31);
    expect(links.get(50)).toBeNull();
    expect(repository.query).toHaveBeenCalledTimes(1);
    const [sql, params] = (repository.query.mock.calls[0] as unknown) as [string, unknown[]];
    expect(sql).toMatch(/JOIN bank_accounts a ON a\.id = p\.source_account_id/);
    expect(sql).toMatch(/LEFT JOIN bank_provider_bills b ON b\.id = COALESCE\(p\.provider_bill_id, p\.bill_id\)/);
    expect(sql).toMatch(/b\.provider_account_id = p\.source_account_id/);
    expect(sql).toMatch(/p\.payment_transaction_id IN \(\?, \?, \?\)/);
    expect(sql).toMatch(/p\.withdrawal_transaction_id IN \(\?, \?, \?\)/);
    expect(sql).toMatch(/p\.charge_transaction_id IN \(\?, \?, \?\)/);
    expect(sql).toMatch(/a\.user_id IS NULL AND a\.organization_id = \?/);
    expect(sql).toMatch(/ORDER BY p\.id/);
    expect(params).toEqual([1, 2, 50, 1, 2, 50, 1, 2, 50, 4]);
  });

  it('scopes a personal owner by user_id', async () => {
    const { query, repository } = setup([]);

    await query.links({ kind: 'user', userId: 7 }, [5]);

    const [sql, params] = (repository.query.mock.calls[0] as unknown) as [string, unknown[]];
    expect(sql).toMatch(/a\.user_id = \? AND a\.organization_id IS NULL/);
    expect(params).toEqual([5, 5, 5, 7]);
  });

  it('runs on the given transactional manager', async () => {
    const { query, repository } = setup([]);
    const manager = { query: jest.fn(async () => [row()]) };

    await expect(query.links(ORG, [1], manager as never)).resolves.toHaveProperty('size', 1);
    expect(manager.query).toHaveBeenCalledTimes(1);
    expect(repository.query).not.toHaveBeenCalled();
  });
});
