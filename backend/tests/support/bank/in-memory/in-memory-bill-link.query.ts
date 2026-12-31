import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { InMemoryBankRepo } from './in-memory-bank-repos.js';
import { Account } from '../../../../src/bank/entities/account.entity.js';
import { BillPayment } from '../../../../src/bank/entities/bill-payment.entity.js';
import { ProviderBill } from '../../../../src/bank/entities/provider-bill.entity.js';
import { linksOf, type BillLinkResponse, type BillLinkRow } from '../../../../src/bank/transactions/bill-link.js';
import type { OwnerScope } from '../../../../src/core/owner/owner-context.js';

// TypeScript stand-in for the joins of `BillLinkQuery` (raw SQL the in-memory repositories cannot
// run). Specs swap it in with `jest.mock(...)` (same class name and constructor injection) or
// construct it directly; the resolution is the production one. The real SQL is covered by
// `bill-link.integration-spec.ts`.

@Injectable()
export class BillLinkQuery {
  private readonly billPayments: InMemoryBankRepo<BillPayment>;
  private readonly accounts: InMemoryBankRepo<Account>;
  private readonly bills: InMemoryBankRepo<ProviderBill>;

  constructor(
    @InjectRepository(BillPayment) billPayments: InMemoryBankRepo<BillPayment>,
    @InjectRepository(Account) accounts: InMemoryBankRepo<Account>,
    @InjectRepository(ProviderBill) bills: InMemoryBankRepo<ProviderBill>,
  ) {
    this.billPayments = billPayments;
    this.accounts = accounts;
    this.bills = bills;
  }

  async links(owner: OwnerScope, transactionIds: number[]): Promise<Map<number, BillLinkResponse | null>> {
    if (transactionIds.length === 0) {
      return new Map();
    }

    const rows = [...this.billPayments.rows]
      .sort((first, second) => first.id - second.id)
      .flatMap((payment) => this.#joined(owner, payment));

    return linksOf(transactionIds, rows);
  }

  // The inner join to the owner's source account and the left join to its own ProviderBill.
  #joined(owner: OwnerScope, payment: BillPayment): BillLinkRow[] {
    const account = this.accounts.rows.find((row) => row.id === payment.sourceAccountId);

    if (!account || !isOwnedBy(owner, account)) {
      return [];
    }

    const billId = payment.providerBillId ?? payment.billId ?? null;
    const bill = this.bills.rows.find((row) => row.id === billId && row.providerAccountId === account.id);
    const [payment_transaction_id, withdrawal_transaction_id, charge_transaction_id] = [
      payment.paymentTransactionId, payment.withdrawalTransactionId, payment.chargeTransactionId,
    ].map((id) => id ?? null);

    return [{
      payment_transaction_id,
      withdrawal_transaction_id,
      charge_transaction_id,
      provider_bill_id: payment.providerBillId ?? null,
      bill_id: payment.billId ?? null,
      due_date: payment.dueDate,
      account_id: account.id,
      account_type: account.type,
      account_name: account.name,
      joined_bill_id: bill?.id ?? null,
      description: bill?.description ?? null,
    }];
  }
}

function isOwnedBy(owner: OwnerScope, account: Account): boolean {
  return owner.kind === 'user'
    ? account.userId === owner.userId && account.organizationId === null
    : account.userId === null && account.organizationId === owner.organizationId;
}
