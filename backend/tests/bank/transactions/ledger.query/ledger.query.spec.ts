import { LedgerQuery } from '../../../../src/bank/transactions/ledger.query.js';
import { buildAccount } from '../../../support/bank/account.js';

function setup(rows: unknown[]) {
  const repository = { query: jest.fn(async () => rows) };

  return { ledger: new LedgerQuery(repository as never), repository };
}

const RAW_ROW = {
  id: '7',
  date: '2026-11-02',
  amount: '-1250',
  description: 'x',
  notes: null,
  category_id: null,
  category_kind: null,
  classification: null,
  sent_to_accountant_at: null,
  payment_generated: '1',
  reconciliation_id: null,
  reconciliation_reconciled_at: null,
  reconciliation_statement_date: null,
  transfer_id: null,
  cumulative: '-1250',
  before_anchor: '0',
};

describe('LedgerQuery#page', () => {
  it('computes payment_generated with an owner-scoped EXISTS, its params before the anchor', async () => {
    const { ledger, repository } = setup([]);
    const account = buildAccount({ id: 4, openingDate: '2026-10-01' });

    await ledger.page({ kind: 'organization', organizationId: 3 }, account, 2, 50);

    expect(repository.query).toHaveBeenCalledTimes(1);
    const [sql, params] = (repository.query.mock.calls[0] as unknown) as [string, unknown[]];
    expect(sql).toMatch(/EXISTS \(/);
    expect(sql).toMatch(/JOIN bank_accounts a ON a\.id = p\.source_account_id/);
    expect(sql).toMatch(/p\.payment_transaction_id = t\.id OR p\.withdrawal_transaction_id = t\.id OR p\.charge_transaction_id = t\.id/);
    expect(sql).toMatch(/a\.user_id IS NULL AND a\.organization_id = \?/);
    expect(sql).toMatch(/\) AS payment_generated/);
    expect(params).toEqual([3, '2026-10-01', 4, 50, 50]);
  });

  it('maps the flag to a boolean', async () => {
    const { ledger } = setup([RAW_ROW, { ...RAW_ROW, id: '6', payment_generated: 0 }]);

    const rows = await ledger.page({ kind: 'user', userId: 7 }, buildAccount({ openingBalance: 0n }), 1, 50);

    expect(rows.map((row) => row.paymentGenerated)).toEqual([true, false]);
  });
});

describe('LedgerQuery#page classification', () => {
  it('selects the column inside and outside the window subquery and maps it', async () => {
    const { ledger, repository } = setup([{ ...RAW_ROW, classification: 'yield' }, RAW_ROW]);

    const rows = await ledger.page({ kind: 'user', userId: 7 }, buildAccount({ openingBalance: 0n }), 1, 50);

    const [sql] = (repository.query.mock.calls[0] as unknown) as [string];
    expect(sql).toMatch(/ledger\.classification/);
    expect(sql).toMatch(/t\.category_id, t\.classification/);
    expect(rows.map((row) => row.classification)).toEqual(['yield', null]);
  });
});

describe('LedgerQuery#page reconciliation', () => {
  const owner = { kind: 'user', userId: 7 } as const;

  it('joins the statement outside the window subquery, scoped to the row account', async () => {
    const { ledger, repository } = setup([]);

    await ledger.page(owner, buildAccount({ id: 4 }), 1, 50);

    const [sql] = (repository.query.mock.calls[0] as unknown) as [string];
    expect(sql).toMatch(/t\.reconciliation_id, t\.account_id/);
    expect(sql).toMatch(/\) ledger\s+LEFT JOIN bank_reconciliations r ON r\.id = ledger\.reconciliation_id AND r\.account_id = ledger\.account_id/);
    expect(sql).toMatch(/ORDER BY ledger\.sort_date DESC, ledger\.id DESC\s+LIMIT \? OFFSET \?/);
  });

  it('maps an uncleared row to null, an open statement and a finished statement', async () => {
    const { ledger } = setup([
      RAW_ROW,
      { ...RAW_ROW, id: '6', reconciliation_id: '3', reconciliation_statement_date: '2026-10-31' },
      {
        ...RAW_ROW,
        id: '5',
        reconciliation_id: 2,
        reconciliation_reconciled_at: new Date('2026-11-01T10:00:00Z'),
        reconciliation_statement_date: '2026-09-30',
      },
    ]);

    const rows = await ledger.page(owner, buildAccount({ openingBalance: 0n }), 1, 50);

    expect(rows.map((row) => row.reconciliation)).toEqual([
      null,
      { id: 3, status: 'open', statementDate: '2026-10-31' },
      { id: 2, status: 'finished', statementDate: '2026-09-30' },
    ]);
  });
});

describe('LedgerQuery#page transfer link', () => {
  const owner = { kind: 'user', userId: 7 } as const;

  it('selects transfer_id without joining the counterpart', async () => {
    const { ledger, repository } = setup([]);

    await ledger.page(owner, buildAccount({ id: 4 }), 1, 50);

    const [sql] = (repository.query.mock.calls[0] as unknown) as [string];
    expect(sql).toMatch(/ledger\.transfer_id/);
    expect(sql).toMatch(/t\.account_id, t\.transfer_id/);
    expect(sql).not.toMatch(/bank_transfers/);
  });

  it('maps transfer_id to a number, or null when the row is not linked', async () => {
    const { ledger } = setup([{ ...RAW_ROW, transfer_id: '9' }, RAW_ROW]);

    const rows = await ledger.page(owner, buildAccount({ openingBalance: 0n }), 1, 50);

    expect(rows.map((row) => row.transferId)).toEqual([9, null]);
  });
});

describe('LedgerQuery#lastReconciledDate', () => {
  it('returns the latest finished statement date', async () => {
    const { ledger, repository } = setup([{ last: '2026-10-31' }]);

    await expect(ledger.lastReconciledDate(4)).resolves.toBe('2026-10-31');

    const [sql, params] = (repository.query.mock.calls[0] as unknown) as [string, unknown[]];
    expect(sql).toMatch(/FROM bank_reconciliations WHERE account_id = \? AND reconciled_at IS NOT NULL/);
    expect(params).toEqual([4]);
  });

  it('returns null when the account has no finished statement', async () => {
    const { ledger } = setup([{ last: null }]);

    await expect(ledger.lastReconciledDate(4)).resolves.toBeNull();
  });
});

describe('LedgerQuery filter', () => {
  const owner = { kind: 'user', userId: 7 } as const;
  const filter = { dateFrom: '2026-01-01', dateTo: '2026-01-31', q: "50%_'x" };
  const account = buildAccount({ id: 4, openingDate: '2026-10-01' });
  const call = (repository: { query: jest.Mock }): [string, unknown[]] =>
    (repository.query.mock.calls[0] as unknown) as [string, unknown[]];

  it('leaves the SQL and params untouched with no filter', async () => {
    const bare = setup([]);
    const empty = setup([]);

    await bare.ledger.page(owner, account, 1, 50);
    await empty.ledger.page(owner, account, 1, 50, {});

    expect(call(empty.repository)).toEqual(call(bare.repository));
    expect(call(bare.repository)[0]).not.toMatch(/LOCATE|WHERE ledger/);

    const count = setup([{ total: '1' }]);
    await count.ledger.count(4, {});

    expect(call(count.repository)).toEqual(['SELECT COUNT(*) AS total FROM bank_transactions WHERE account_id = ?', [4]]);
  });

  it('filters the count with parameters only', async () => {
    const { ledger, repository } = setup([{ total: '3' }]);

    await expect(ledger.count(4, filter)).resolves.toBe(3);

    const [sql, params] = call(repository);
    expect(sql).toBe('SELECT COUNT(*) AS total FROM bank_transactions WHERE account_id = ? AND date >= ? AND date <= ?'
      + ' AND (LOCATE(LOWER(?), LOWER(description)) > 0 OR LOCATE(LOWER(?), LOWER(notes)) > 0'
      + ' OR LOCATE(LOWER(?), LOWER(counterparty)) > 0)');
    expect(params).toEqual([4, '2026-01-01', '2026-01-31', filter.q, filter.q, filter.q]);
  });

  it('filters the page outside the window subquery, before the LIMIT', async () => {
    const { ledger, repository } = setup([]);

    await ledger.page(owner, account, 2, 50, filter);

    const [sql, params] = call(repository);
    const [inner, outer] = sql.split(') ledger');
    expect(inner).not.toMatch(/LOCATE|t\.date >=|t\.date <=/);
    expect(outer).toMatch(/WHERE ledger\.sort_date >= \? AND ledger\.sort_date <= \? AND \(LOCATE\(LOWER\(\?\), LOWER\(ledger\.description\)\) > 0/);
    expect(outer).toMatch(/ledger\.counterparty\)\) > 0\)\s+ORDER BY[^]*LIMIT \? OFFSET \?/);
    expect(sql).not.toContain(filter.q);
    expect(params).toEqual([7, '2026-10-01', 4, '2026-01-01', '2026-01-31', filter.q, filter.q, filter.q, 50, 50]);
  });
});
