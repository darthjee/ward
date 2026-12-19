import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { InMemoryBankRepo } from './in-memory-bank-repos.js';
import { Account } from '../../../../src/bank/entities/account.entity.js';
import { BillPayment } from '../../../../src/bank/entities/bill-payment.entity.js';
import type { OwnerScope } from '../../../../src/core/owner/owner-context.js';

// TypeScript stand-in for the owner-scoped EXISTS of `PaymentGeneratedQuery` (raw SQL the
// in-memory repositories cannot run). Specs swap it in with `jest.mock(...)` (same class name and
// constructor injection) or construct it directly. Like the SQL, a payment counts only when its
// source account belongs to the owner. The real SQL is covered by
// `payment-generated.integration-spec.ts`.

const REFS = ['paymentTransactionId', 'withdrawalTransactionId', 'chargeTransactionId'] as const;

// The ids of the transactions referenced by a bill payment whose source account belongs to the
// owner — the same rule as `paymentGeneratedExistsSql`, shared with the in-memory ledger.
export function paymentGeneratedIds(
  owner: OwnerScope,
  billPayments: InMemoryBankRepo<BillPayment>,
  accounts: InMemoryBankRepo<Account>,
): Set<number> {
  const ownedBy = (account: Account): boolean => owner.kind === 'user'
    ? account.userId === owner.userId && account.organizationId === null
    : account.userId === null && account.organizationId === owner.organizationId;
  const owned = new Set(accounts.rows.filter(ownedBy).map((account) => account.id));

  return new Set(billPayments.rows
    .filter((payment) => owned.has(payment.sourceAccountId))
    .flatMap((payment) => REFS.map((ref) => payment[ref]))
    .filter((id): id is number => id !== null && id !== undefined));
}

@Injectable()
export class PaymentGeneratedQuery {
  static calls = 0;
  private readonly billPayments: InMemoryBankRepo<BillPayment>;
  private readonly accounts: InMemoryBankRepo<Account>;

  constructor(
    @InjectRepository(BillPayment) billPayments: InMemoryBankRepo<BillPayment>,
    @InjectRepository(Account) accounts: InMemoryBankRepo<Account>,
  ) {
    this.billPayments = billPayments;
    this.accounts = accounts;
  }

  async isPaymentGenerated(owner: OwnerScope, transactionId: number): Promise<boolean> {
    PaymentGeneratedQuery.calls++;
    return paymentGeneratedIds(owner, this.billPayments, this.accounts).has(transactionId);
  }
}
