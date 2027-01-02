import { Reconciliation } from '../../../src/bank/entities/reconciliation.entity.js';
import { Transaction } from '../../../src/bank/entities/transaction.entity.js';
import { buildPagination } from '../../../src/bank/pagination.js';
import { handOffMark, serializeLedger, serializeTransaction } from '../../../src/bank/transactions/transaction-response.js';
import { pairCounterparts, type TransferLegRow } from '../../../src/bank/transfers/transfer-counterpart.query.js';
import { buildAccount } from '../../support/bank/account.js';

const SENT_AT = new Date('2026-11-09T12:00:00Z');
const provider = buildAccount({ type: 'provider_expense', currency: 'BRL', openingDate: '2026-10-01' });

function buildTransaction(fields: Partial<Transaction> = {}): Transaction {
  return Object.assign(new Transaction(), {
    id: 3,
    accountId: 1,
    date: '2026-01-02',
    amount: 500n,
    description: 'Sushi',
    notes: 'n',
    counterparty: 'Jane Doe',
    sentToAccountantAt: null,
    createdAt: new Date(0),
    updatedAt: new Date(1),
    ...fields,
  });
}

function leg(fields: Partial<TransferLegRow> = {}): TransferLegRow {
  return { id: 4, transferId: 5, accountId: 1, accountName: 'Checking', accountType: 'regular', accountArchived: false, cleared: false, scheduleId: null, ...fields };
}

describe('handOffMark', () => {
  it('is the mark on a provider-expense charge', () => {
    expect(handOffMark(provider, -1n, SENT_AT, null)).toEqual({ sent_to_accountant_at: SENT_AT });
    expect(handOffMark(provider, -1n, null, null)).toEqual({ sent_to_accountant_at: null });
    expect(handOffMark(provider, -1n, undefined, null)).toEqual({ sent_to_accountant_at: null });
  });

  it.each([null, 'income' as const])('is empty on an unmarked provider-expense payment (category kind %p)', (kind) => {
    expect(handOffMark(provider, 1n, null, kind)).toEqual({});
  });

  it('is the mark on a provider-expense refund, sent or not', () => {
    expect(handOffMark(provider, 1n, null, 'expense')).toEqual({ sent_to_accountant_at: null });
    expect(handOffMark(provider, 1n, SENT_AT, 'expense')).toEqual({ sent_to_accountant_at: SENT_AT });
  });

  it('keeps showing the mark of a row that stopped being a refund', () => {
    expect(handOffMark(provider, 1n, SENT_AT, 'income')).toEqual({ sent_to_accountant_at: SENT_AT });
  });

  it.each(['regular', 'debt', 'investment'])('is empty on a %s account, even for a charge', (type) => {
    expect(handOffMark(buildAccount({ type }), -1n, SENT_AT, null)).toEqual({});
  });
});

describe('serializeTransaction', () => {
  it('returns the public fields with the amount in the currency exponent', () => {
    const transaction = buildTransaction();

    expect(serializeTransaction(transaction, buildAccount({ currency: 'JPY' }), false, null, null)).toEqual({
      id: 3,
      date: '2026-01-02',
      amount: '500',
      description: 'Sushi',
      notes: 'n',
      counterparty: 'Jane Doe',
      category_id: null,
      payment_generated: false,
      reconciliation: null,
      transfer: null,
      bill: null,
      created_at: new Date(0),
      updated_at: new Date(1),
    });
  });

  it('carries a null counterparty as null', () => {
    expect(serializeTransaction(buildTransaction({ counterparty: null }), buildAccount(), false, null, null)).toMatchObject({
      counterparty: null,
    });
  });

  it('carries payment_generated: true for a payment-generated transaction', () => {
    expect(serializeTransaction(buildTransaction(), buildAccount(), true, null, null)).toMatchObject({ payment_generated: true });
  });

  it('carries sent_to_accountant_at on a provider-expense charge (sent or unsent)', () => {
    expect(serializeTransaction(buildTransaction({ amount: -500n, sentToAccountantAt: SENT_AT }), provider, false, null, null))
      .toMatchObject({ amount: '-5.00', sent_to_accountant_at: SENT_AT });
    expect(serializeTransaction(buildTransaction({ amount: -500n }), provider, false, null, null))
      .toMatchObject({ sent_to_accountant_at: null });
  });

  it('omits the key on a provider-expense payment', () => {
    expect(serializeTransaction(buildTransaction({ amount: 500n }), provider, false, null, null)).not.toHaveProperty('sent_to_accountant_at');
  });

  it('omits the key on a charge of another account type', () => {
    expect(serializeTransaction(buildTransaction({ amount: -500n }), buildAccount({ type: 'regular' }), false, null, null))
      .not.toHaveProperty('sent_to_accountant_at');
  });
});

describe('serializeTransaction transfer', () => {
  const linked = buildTransaction({ transferId: 5 });
  const counterparts = (transferRow: Partial<TransferLegRow> = {}) => pairCounterparts([linked], [
    leg({ id: 3 }),
    leg({ id: 4, accountId: 2, accountName: 'Savings', accountType: 'investment', ...transferRow }),
  ]);
  const serialize = (transfer: ReturnType<typeof pairCounterparts>) =>
    serializeTransaction(linked, buildAccount(), false, null, null, transfer.get(linked.id));

  it('is null on an unlinked row, never leaking the raw transfer id', () => {
    const response = serializeTransaction(buildTransaction(), buildAccount(), false, null, null);

    expect(response.transfer).toBeNull();
    expect(response).not.toHaveProperty('transfer_id');
    expect(response).not.toHaveProperty('transferId');
  });

  it('carries the counterpart of a linked row, without its account number', () => {
    const response = serialize(counterparts());

    expect(response.transfer).toEqual({
      id: 5,
      schedule_id: null,
      counterpart: {
        transaction_id: 4,
        account_id: 2,
        account_name: 'Savings',
        account_type: 'investment',
        account_archived: false,
        cleared: false,
      },
    });
    expect(response).not.toHaveProperty('transfer_id');
    expect(response).not.toHaveProperty('transferId');
    expect(JSON.stringify(response.transfer)).not.toMatch(/number|balance|currency/);
  });

  it('tells when the counterpart is cleared and its account archived', () => {
    expect(serialize(counterparts({ cleared: true, accountArchived: true })).transfer?.counterpart)
      .toMatchObject({ cleared: true, account_archived: true });
  });

  it('is null on an orphan leg (no other row carries its transfer id)', () => {
    expect(serialize(pairCounterparts([linked], [leg({ id: 3 })])).transfer).toBeNull();
  });
});

describe('serializeLedger transfer', () => {
  const account = buildAccount({ currency: 'BRL' });
  const base = { date: '2026-11-01', amount: -1n, description: 'x', notes: null, counterparty: null, categoryId: null, categoryKind: null, classification: null, sentToAccountantAt: null, paymentGenerated: false, reconciliation: null, transferId: null, balance: 1n };
  const rows = [{ ...base, id: 3, transferId: 5 }, { ...base, id: 2, transferId: 6 }, { ...base, id: 1, transferId: null }];

  it('looks each row up in the counterpart map, null for an orphan leg and an unlinked row', () => {
    const map = pairCounterparts(rows, [leg({ id: 3 }), leg({ id: 4 }), leg({ id: 2, transferId: 6 })]);

    const response = serializeLedger(account, rows, null, buildPagination(1, 50, 3), null, map);

    expect(response.transactions.map((row) => row.transfer?.counterpart.transaction_id ?? row.transfer)).toEqual([4, null, null]);
    response.transactions.forEach((row) => {
      expect(row).toHaveProperty('transfer');
      expect(row).not.toHaveProperty('transferId');
      expect(row).not.toHaveProperty('transfer_id');
    });
  });

  it('is present as null on the rows of a provider-expense ledger', () => {
    const response = serializeLedger(provider, [rows[2]], null, buildPagination(1, 50, 1), null);

    expect(response.transactions[0].transfer).toBeNull();
  });
});

describe('serializeTransaction reconciliation', () => {
  const statement = (reconciledAt: Date | null) =>
    Object.assign(new Reconciliation(), { id: 4, accountId: 1, statementDate: '2026-01-31', reconciledAt });

  it('maps the statement of a ticked transaction as open', () => {
    expect(serializeTransaction(buildTransaction(), buildAccount(), false, statement(null), null).reconciliation)
      .toEqual({ id: 4, status: 'open', statement_date: '2026-01-31' });
  });

  it('maps the statement of a cleared transaction as finished', () => {
    expect(serializeTransaction(buildTransaction(), buildAccount(), false, statement(new Date(5)), null).reconciliation)
      .toEqual({ id: 4, status: 'finished', statement_date: '2026-01-31' });
  });
});

describe('serializeLedger', () => {
  const account = buildAccount({ currency: 'BRL', openingDate: '2026-10-01' });
  const rows = [{ id: 7, date: '2026-11-01', amount: -1250n, description: 'x', notes: null, counterparty: 'Jane Doe', categoryId: null, categoryKind: null, classification: null, sentToAccountantAt: null, paymentGenerated: false, reconciliation: null, transferId: null, balance: 98750n }];

  it('builds the envelope with the opening row', () => {
    expect(serializeLedger(account, rows, 100000n, buildPagination(1, 50, 1), '2026-10-31')).toEqual({
      transactions: [{ id: 7, date: '2026-11-01', amount: '-12.50', description: 'x', notes: null, counterparty: 'Jane Doe', category_id: null, payment_generated: false, reconciliation: null, transfer: null, bill: null, balance: '987.50' }],
      opening: { date: '2026-10-01', amount: '1000.00', balance: '1000.00' },
      pagination: { page: 1, per_page: 50, total_pages: 1, total_count: 1 },
      last_reconciled_date: '2026-10-31',
    });
  });

  it('maps the reconciliation of a row, open or finished, and null when the row is on none', () => {
    const open = { id: 4, status: 'open' as const, statementDate: '2026-10-31' };
    const finished = { id: 3, status: 'finished' as const, statementDate: '2026-09-30' };

    const response = serializeLedger(
      account,
      [{ ...rows[0], reconciliation: open }, { ...rows[0], id: 6, reconciliation: finished }, { ...rows[0], id: 5 }],
      null,
      buildPagination(1, 50, 3),
      null,
    );

    expect(response.transactions.map((row) => row.reconciliation)).toEqual([
      { id: 4, status: 'open', statement_date: '2026-10-31' },
      { id: 3, status: 'finished', statement_date: '2026-09-30' },
      null,
    ]);
  });

  it('never carries the reconciliation on the virtual opening row', () => {
    expect(serializeLedger(account, rows, 100000n, buildPagination(1, 50, 1), null).opening).not.toHaveProperty('reconciliation');
  });

  it('carries the payment-generated flag of every row', () => {
    const generated = serializeLedger(account, [{ ...rows[0], paymentGenerated: true }], null, buildPagination(1, 50, 1), null);

    expect(generated.transactions[0].payment_generated).toBe(true);
  });

  it('sets opening to null when not on the last page', () => {
    expect(serializeLedger(account, rows, null, buildPagination(1, 50, 120), null).opening).toBeNull();
  });

  it('marks only the charges of a provider-expense account, never the opening row', () => {
    const providerRows = [
      { id: 8, date: '2026-11-02', amount: 5000n, description: 'Payment', notes: null, counterparty: null, categoryId: null, categoryKind: null, classification: null, sentToAccountantAt: null, paymentGenerated: false, reconciliation: null, transferId: null, balance: 1n },
      { id: 7, date: '2026-11-01', amount: -1250n, description: 'Charge', notes: null, counterparty: null, categoryId: null, categoryKind: null, classification: null, sentToAccountantAt: SENT_AT, paymentGenerated: false, reconciliation: null, transferId: null, balance: 2n },
      { id: 6, date: '2026-10-30', amount: -100n, description: 'Charge', notes: null, counterparty: null, categoryId: null, categoryKind: null, classification: null, sentToAccountantAt: null, paymentGenerated: false, reconciliation: null, transferId: null, balance: 3n },
    ];

    const response = serializeLedger(provider, providerRows, 0n, buildPagination(1, 50, 3), null);

    expect(response.transactions[0]).not.toHaveProperty('sent_to_accountant_at');
    expect(response.transactions[1]).toMatchObject({ sent_to_accountant_at: SENT_AT });
    expect(response.transactions[2]).toMatchObject({ sent_to_accountant_at: null });
    expect(response.opening).not.toHaveProperty('sent_to_accountant_at');
  });

  it('never carries the key on another account type', () => {
    const response = serializeLedger(account, [{ ...rows[0], sentToAccountantAt: SENT_AT }], 100000n, buildPagination(1, 50, 1), null);

    expect(response.transactions[0]).not.toHaveProperty('sent_to_accountant_at');
  });
});

describe('category_id', () => {
  it('is the category of a transaction, with the mark of a refund', () => {
    const refund = buildTransaction({ categoryId: 9 });

    expect(serializeTransaction(refund, provider, false, null, 'expense'))
      .toMatchObject({ category_id: 9, sent_to_accountant_at: null });
  });

  it('is the category of a ledger row, with the mark of a refund', () => {
    const row = {
      id: 7, date: '2026-11-01', amount: 100n, description: 'Refund', notes: null, counterparty: null, categoryId: 9,
      categoryKind: 'expense' as const, classification: null, sentToAccountantAt: null, paymentGenerated: false, reconciliation: null, transferId: null, balance: 1n,
    };

    const response = serializeLedger(provider, [row], null, buildPagination(1, 50, 1), null);

    expect(response.transactions[0]).toMatchObject({ category_id: 9, sent_to_accountant_at: null });
  });
});

describe('bill', () => {
  const bill = { kind: 'provider_bill' as const, id: 31, description: 'Internet', due_date: '2026-11-08' };
  const row = {
    id: 7, date: '2026-11-01', amount: -1n, description: 'x', notes: null, counterparty: null, categoryId: null, categoryKind: null, classification: null,
    sentToAccountantAt: null, paymentGenerated: true, reconciliation: null, transferId: null, balance: 1n,
  };

  it('is the given link of a transaction, and null by default', () => {
    expect(serializeTransaction(buildTransaction(), buildAccount(), true, null, null, null, bill).bill).toEqual(bill);
    expect(serializeTransaction(buildTransaction(), buildAccount(), false, null, null)).toHaveProperty('bill', null);
  });

  it('is looked up by transaction id on ledger rows, null when missing, and absent on the opening row', () => {
    const response = serializeLedger(
      provider, [row, { ...row, id: 6 }, { ...row, id: 5 }], 0n, buildPagination(1, 50, 3), null, new Map(), new Map([[7, bill], [6, null]]),
    );

    expect(response.transactions.map((item) => item.bill)).toEqual([bill, null, null]);
    response.transactions.forEach((item) => expect(item).toHaveProperty('bill'));
    expect(response.opening).not.toHaveProperty('bill');
  });
});
