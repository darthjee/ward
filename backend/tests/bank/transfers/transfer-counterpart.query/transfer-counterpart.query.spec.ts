import { pairCounterparts, TransferCounterpartQuery, type TransferLegRow } from '../../../../src/bank/transfers/transfer-counterpart.query.js';
import { PERSONAL, ORGANIZATION } from '../../../support/bank/account.js';

const leg = (fields: Partial<TransferLegRow>): TransferLegRow => ({
  id: 1, transferId: 10, accountId: 3, accountName: 'Savings', accountType: 'investment', accountArchived: false, cleared: false, scheduleId: null, ...fields,
});

const raw = (id: number, transferId: number, fields: object = {}) =>
  ({ id: String(id), transfer_id: transferId, account_id: id * 10, name: `A${id}`, type: 'regular', archived_at: null, reconciled_at: null, schedule_id: null, ...fields });

describe('pairCounterparts', () => {
  it('gives each row the other leg of its transfer', () => {
    const legs = [leg({ id: 1, accountId: 3 }), leg({ id: 2, accountId: 4, accountName: 'Checking', accountType: 'regular', cleared: true })];
    const result = pairCounterparts([{ id: 1, transferId: 10 }, { id: 2, transferId: 10 }], legs);

    expect(result.get(1)).toEqual({
      id: 10,
      schedule_id: null,
      counterpart: {
        transaction_id: 2, account_id: 4, account_name: 'Checking', account_type: 'regular', account_archived: false, cleared: true,
      },
    });
    expect(result.get(2)?.counterpart.transaction_id).toBe(1);
  });

  it('answers null for an unlinked row and for an orphan leg', () => {
    const result = pairCounterparts([{ id: 1, transferId: 10 }, { id: 5, transferId: null }], [leg({ id: 1 })]);

    expect([...result]).toEqual([[1, null], [5, null]]);
  });
});

describe('TransferCounterpartQuery', () => {
  const setup = (rows: unknown[] = []) => {
    const repository = { query: jest.fn(async () => rows) };
    const query = new TransferCounterpartQuery(repository as never);
    const call = () => (repository.query.mock.calls[0] as unknown) as [string, unknown[]];

    return { query, repository, call };
  };

  it('runs one owner-scoped query over the distinct transfer ids', async () => {
    const { query, repository, call } = setup([
      raw(1, 10, { schedule_id: '6' }), raw(2, 10, { archived_at: new Date(), reconciled_at: new Date(), schedule_id: 6 }), raw(3, 11),
    ]);
    const rows = [{ id: 1, transferId: 10 }, { id: 2, transferId: 10 }, { id: 3, transferId: 11 }, { id: 4, transferId: null }];

    const result = await query.counterparts(ORGANIZATION, rows);

    expect(repository.query).toHaveBeenCalledTimes(1);
    const [sql, params] = call();
    expect(sql).toMatch(/t\.transfer_id IN \(\?, \?\)/);
    expect(sql).toMatch(/a\.user_id IS NULL AND a\.organization_id = \?/);
    expect(sql).toMatch(/r\.id = t\.reconciliation_id AND r\.account_id = t\.account_id/);
    expect(sql).not.toMatch(/account_number|balance|currency/);
    expect(params).toEqual([10, 11, 3]);
    expect(sql).toMatch(/LEFT JOIN bank_transfer_occurrences o ON o\.transfer_id = t\.transfer_id/);
    expect([result.get(1)?.schedule_id, result.get(2)?.schedule_id]).toEqual([6, 6]);
    expect(result.get(1)?.counterpart).toMatchObject({ transaction_id: 2, account_id: 20, account_archived: true, cleared: true });
    expect(result.get(2)?.counterpart).toMatchObject({ transaction_id: 1, account_archived: false, cleared: false });
    expect(result.get(3)).toBeNull();
    expect(result.get(4)).toBeNull();
  });

  it('does not query when no row is linked', async () => {
    const { query, repository } = setup();

    await expect(query.counterparts(PERSONAL, [{ id: 1, transferId: null }])).resolves.toEqual(new Map([[1, null]]));
    await expect(query.counterparts(PERSONAL, [])).resolves.toEqual(new Map());
    expect(repository.query).not.toHaveBeenCalled();
  });

  it('reads through a given transactional manager', async () => {
    const { query, repository } = setup();
    const manager = { query: jest.fn(async () => []) };

    await query.counterparts(PERSONAL, [{ id: 1, transferId: 10 }], manager as never);

    expect(manager.query).toHaveBeenCalledTimes(1);
    expect(repository.query).not.toHaveBeenCalled();
  });
});
