import { DUE_DATE, PAID_AMOUNT } from './bills.fixtures.js';
import { BillPayment } from '../../../../src/bank/entities/bill-payment.entity.js';
import type { InMemoryBankRepos } from '../in-memory/in-memory-bank-repos.js';

// Writers of the in-memory repos for the one-off bills e2e specs; they take `repos` explicitly so
// the builders in `bills.fixtures.ts` stay free of it.

export const addPayment = (repos: InMemoryBankRepos, sourceAccountId: number, billId: number, status: 'paid' | 'skipped') =>
  repos.billPayments.save(Object.assign(new BillPayment(), {
    sourceAccountId,
    billId,
    dueDate: DUE_DATE,
    status,
    paidOn: status === 'paid' ? DUE_DATE : null,
    amount: status === 'paid' ? PAID_AMOUNT : null,
    payingAccountId: null,
    paymentTransactionId: null,
    withdrawalTransactionId: null,
    chargeTransactionId: null,
  }));
