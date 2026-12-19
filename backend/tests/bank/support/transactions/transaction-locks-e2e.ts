import type { INestApplication } from '@nestjs/common';
import { BillPayment } from '../../../../src/bank/entities/bill-payment.entity.js';
import { ALICE } from '../build-bank-test-app.js';
import type { InMemoryBankRepos } from '../in-memory/in-memory-bank-repos.js';
import { reconcileRow, type RowState, transactionRequests } from '../lock-states-e2e.js';
import { reconciliationClient, type ReconciliationClient } from '../reconciliations/reconciliation-e2e.js';

// The per-context closure shared by the transaction lock e2e specs (`transaction-locks`,
// `transaction-locks.concurrency`). The helpers read `app` / `repos` lazily: the specs assign them
// in `beforeAll`.

export const STATEMENT_BALANCE = '1010.00';

/**
 * Builds the transaction lock helpers of one context.
 * @param {() => INestApplication} getApp - The spec's app (read lazily).
 * @param {() => InMemoryBankRepos} getRepos - The spec's in-memory repositories (read lazily).
 * @param {number | null} orgId - The organization, or `null` for Personal.
 * @returns {object} The helpers.
 */
export function transactionLockE2e(getApp: () => INestApplication, getRepos: () => InMemoryBankRepos, orgId: number | null) {
  const api = (): ReconciliationClient => reconciliationClient(getApp(), orgId);
  const requests = () => transactionRequests(getApp(), api().base);

  return {
    api,
    patch: (accountId: number, id: number, body: object, user = ALICE) => requests().patch(accountId, id, body, user),
    remove: (accountId: number, id: number, user = ALICE) => requests().remove(accountId, id, user),
    rowOf: (id: number) => getRepos().transactions.rows.find((row) => row.id === id)!,
    /** A 10.00 row dated 2026-01-10 on a fresh account (opening 2026-01-01, 1000.00), in the given state. */
    seed: async (state: RowState) => {
      const client = api();
      const { id: accountId } = await client.account();
      const id = await client.transaction(accountId, '2026-01-10', '10.00');
      const statement = await reconcileRow(client, accountId, id, STATEMENT_BALANCE, state);

      return { client, accountId, id, statement };
    },
    /** Records a paid bill payment charged by the given transaction, making it payment-generated. */
    addPayment: (accountId: number, transactionId: number) =>
      getRepos().billPayments.save(Object.assign(new BillPayment(), {
        sourceAccountId: accountId,
        billId: null,
        dueDate: '2026-01-10',
        status: 'paid',
        paidOn: '2026-01-10',
        amount: 1000n,
        payingAccountId: null,
        paymentTransactionId: null,
        withdrawalTransactionId: null,
        chargeTransactionId: transactionId,
      })),
  };
}
