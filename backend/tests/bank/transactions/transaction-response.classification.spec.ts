import { Transaction } from '../../../src/bank/entities/transaction.entity.js';
import { buildPagination } from '../../../src/bank/pagination.js';
import { serializeLedger, serializeTransaction } from '../../../src/bank/transactions/transaction-response.js';
import { buildAccount } from '../../support/bank/account.js';

const investment = buildAccount({ type: 'investment' });
const row = {
  id: 7, date: '2026-11-01', amount: -1n, description: 'x', notes: null, counterparty: null, categoryId: null, categoryKind: null,
  classification: 'yield' as const, sentToAccountantAt: null, paymentGenerated: false, reconciliation: null, transferId: null, balance: 1n,
};

function buildTransaction(fields: Partial<Transaction>): Transaction {
  return Object.assign(new Transaction(), { id: 3, accountId: 1, date: '2026-01-02', amount: 500n, description: 'x', ...fields });
}

describe('transaction response classification', () => {
  it('is the stored value of an investment row, other when NULL (a legacy row)', () => {
    expect(serializeTransaction(buildTransaction({ classification: 'application' }), investment, false, null, null).classification)
      .toBe('application');
    expect(serializeTransaction(buildTransaction({ classification: null }), investment, false, null, null).classification)
      .toBe('other');

    const response = serializeLedger(investment, [row, { ...row, id: 6, classification: null }], 0n, buildPagination(1, 50, 2), null);

    expect(response.transactions.map((item) => item.classification)).toEqual(['yield', 'other']);
    expect(response.opening).not.toHaveProperty('classification');
  });

  it.each(['regular', 'debt', 'provider_expense', 'credit_card'])('is absent on a %s account', (type) => {
    const account = buildAccount({ type });

    expect(serializeTransaction(buildTransaction({ classification: 'yield' }), account, false, null, null))
      .not.toHaveProperty('classification');
    expect(serializeLedger(account, [row], 0n, buildPagination(1, 50, 1), null).transactions[0])
      .not.toHaveProperty('classification');
  });
});
