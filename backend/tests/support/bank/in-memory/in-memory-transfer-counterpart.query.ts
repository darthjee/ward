import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { InMemoryBankRepo } from './in-memory-bank-repos.js';
import { Account } from '../../../../src/bank/entities/account.entity.js';
import { Reconciliation } from '../../../../src/bank/entities/reconciliation.entity.js';
import { Transaction } from '../../../../src/bank/entities/transaction.entity.js';
import { TransferOccurrence } from '../../../../src/bank/entities/transfer-occurrence.entity.js';
import type { pairCounterparts, transferIdsOf, TransferLegRow, TransferRowRef } from '../../../../src/bank/transfers/transfer-counterpart.query.js';
import type { TransferResponse } from '../../../../src/bank/transfers/transfer-response.js';
import type { OwnerScope } from '../../../../src/core/owner/owner-context.js';

// TypeScript stand-in for the owner-scoped join of `TransferCounterpartQuery` (raw SQL the
// in-memory repositories cannot run). Specs swap it in with `jest.mock(...)` (same class name and
// constructor injection) or construct it directly. The mapping is the real one; the real SQL is
// covered by `transfer-counterpart.integration-spec.ts`.
//
// Inside the `jest.mock` factory this file's import of the real module resolves to the mock itself,
// so the pure helpers are taken with `jest.requireActual`.

const actual = (): { pairCounterparts: typeof pairCounterparts; transferIdsOf: typeof transferIdsOf } =>
  jest.requireActual('../../../../src/bank/transfers/transfer-counterpart.query.js');

@Injectable()
export class TransferCounterpartQuery {
  // Counts the lookups that would reach the database, so specs can assert batching.
  static calls = 0;
  private readonly transactions: InMemoryBankRepo<Transaction>;
  private readonly accounts: InMemoryBankRepo<Account>;
  private readonly reconciliations: InMemoryBankRepo<Reconciliation>;
  private readonly occurrences: InMemoryBankRepo<TransferOccurrence> | undefined;

  constructor(
    @InjectRepository(Transaction) transactions: InMemoryBankRepo<Transaction>,
    @InjectRepository(Account) accounts: InMemoryBankRepo<Account>,
    @InjectRepository(Reconciliation) reconciliations: InMemoryBankRepo<Reconciliation>,
    @InjectRepository(TransferOccurrence) occurrences?: InMemoryBankRepo<TransferOccurrence>,
  ) {
    this.transactions = transactions;
    this.accounts = accounts;
    this.reconciliations = reconciliations;
    this.occurrences = occurrences;
  }

  async counterparts(owner: OwnerScope, rows: TransferRowRef[]): Promise<Map<number, TransferResponse | null>> {
    const ids = actual().transferIdsOf(rows);

    if (ids.length > 0) TransferCounterpartQuery.calls++;

    return actual().pairCounterparts(rows, this.#legs(owner, ids));
  }

  #legs(owner: OwnerScope, ids: number[]): TransferLegRow[] {
    return this.transactions.rows
      .filter((row) => row.transferId !== null && ids.includes(row.transferId))
      .flatMap((row) => {
        const account = this.accounts.rows.find((candidate) => candidate.id === row.accountId && ownedBy(owner, candidate));

        return account ? [this.#leg(row, account)] : [];
      });
  }

  #leg(row: Transaction, account: Account): TransferLegRow {
    const statement = this.reconciliations.rows.find(
      (candidate) => candidate.id === row.reconciliationId && candidate.accountId === row.accountId,
    );

    return {
      id: row.id,
      transferId: row.transferId as number,
      accountId: account.id,
      accountName: account.name,
      accountType: account.type,
      accountArchived: Boolean(account.archivedAt),
      cleared: Boolean(statement?.reconciledAt),
      scheduleId: this.occurrences?.rows.find((candidate) => candidate.transferId === row.transferId)?.scheduleId ?? null,
    };
  }
}

function ownedBy(owner: OwnerScope, account: Account): boolean {
  return owner.kind === 'user'
    ? account.userId === owner.userId && account.organizationId === null
    : account.userId === null && account.organizationId === owner.organizationId;
}
