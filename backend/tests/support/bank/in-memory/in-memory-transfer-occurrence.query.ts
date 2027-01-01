import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { InMemoryBankRepo } from './in-memory-bank-repos.js';
import { Account } from '../../../../src/bank/entities/account.entity.js';
import { Transaction } from '../../../../src/bank/entities/transaction.entity.js';
import { TransferOccurrence } from '../../../../src/bank/entities/transfer-occurrence.entity.js';
import type { PairSourceAccount } from '../../../../src/bank/transfer-schedules/transfer-occurrence-response.js';
import type { OwnerScope } from '../../../../src/core/owner/owner-context.js';

// TypeScript stand-in for `TransferOccurrenceQuery` (raw SQL the in-memory repositories cannot
// run). The real SQL is covered by `transfer-occurrence.query.integration-spec.ts`.

@Injectable()
export class TransferOccurrenceQuery {
  private readonly occurrences: InMemoryBankRepo<TransferOccurrence>;
  private readonly transactions: InMemoryBankRepo<Transaction>;
  private readonly accounts: InMemoryBankRepo<Account>;

  constructor(
    @InjectRepository(TransferOccurrence) occurrences: InMemoryBankRepo<TransferOccurrence>,
    @InjectRepository(Transaction) transactions: InMemoryBankRepo<Transaction>,
    @InjectRepository(Account) accounts: InMemoryBankRepo<Account>,
  ) {
    this.occurrences = occurrences;
    this.transactions = transactions;
    this.accounts = accounts;
  }

  async page(scheduleId: number, page: number, perPage: number): Promise<[TransferOccurrence[], number]> {
    return this.occurrences.findAndCount({
      where: { scheduleId },
      order: { nominalDate: 'DESC' },
      skip: (page - 1) * perPage,
      take: perPage,
    });
  }

  async sourceAccounts(owner: OwnerScope, transferIds: number[]): Promise<Map<number, PairSourceAccount>> {
    const sources = this.transactions.rows
      .filter((row) => row.transferId !== null && transferIds.includes(row.transferId) && row.amount < 0n)
      .flatMap((row) => {
        const account = this.accounts.rows.find((candidate) => candidate.id === row.accountId && ownedBy(owner, candidate));

        return account ? [[row.transferId as number, { id: account.id, type: account.type }] as const] : [];
      });

    return new Map(sources);
  }
}

function ownedBy(owner: OwnerScope, account: Account): boolean {
  return owner.kind === 'user'
    ? account.userId === owner.userId && account.organizationId === null
    : account.userId === null && account.organizationId === owner.organizationId;
}
