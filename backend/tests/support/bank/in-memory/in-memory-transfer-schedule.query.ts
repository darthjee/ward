import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { InMemoryBankRepo } from './in-memory-bank-repos.js';
import { Account } from '../../../../src/bank/entities/account.entity.js';
import { TransferOccurrence } from '../../../../src/bank/entities/transfer-occurrence.entity.js';
import { TransferSchedule } from '../../../../src/bank/entities/transfer-schedule.entity.js';
import type { OwnerScope } from '../../../../src/core/owner/owner-context.js';

// TypeScript stand-in for `TransferScheduleQuery` (a join the in-memory repositories cannot run).
// Specs swap it in with `jest.mock(...)` (same class name and constructor injection); the real SQL
// is covered by `transfer-schedule.query.integration-spec.ts`.

@Injectable()
export class TransferScheduleQuery {
  private readonly schedules: InMemoryBankRepo<TransferSchedule>;
  private readonly occurrences: InMemoryBankRepo<TransferOccurrence>;
  private readonly accounts: InMemoryBankRepo<Account>;

  constructor(
    @InjectRepository(TransferSchedule) schedules: InMemoryBankRepo<TransferSchedule>,
    @InjectRepository(TransferOccurrence) occurrences: InMemoryBankRepo<TransferOccurrence>,
    @InjectRepository(Account) accounts: InMemoryBankRepo<Account>,
  ) {
    this.schedules = schedules;
    this.occurrences = occurrences;
    this.accounts = accounts;
  }

  async page(owner: OwnerScope, page: number, perPage: number): Promise<[TransferSchedule[], number]> {
    const owned = (await this.#owned(owner)).sort((a, b) => a.status.localeCompare(b.status) || a.id - b.id);

    return [owned.slice((page - 1) * perPage, page * perPage), owned.length];
  }

  async findOwned(owner: OwnerScope, id: number): Promise<TransferSchedule | null> {
    return (await this.#owned(owner)).find((schedule) => schedule.id === id) ?? null;
  }

  async countOpen(owner: OwnerScope): Promise<number> {
    return (await this.#owned(owner)).filter((schedule) => schedule.status !== 'stopped').length;
  }

  async accountsById(owner: OwnerScope, ids: number[]): Promise<Map<number, Account>> {
    const owned = this.accounts.rows.filter((account) => ids.includes(account.id) && ownedBy(owner, account));

    return new Map(owned.map((account) => [account.id, account]));
  }

  async periodRows(scheduleIds: number[], since: string): Promise<TransferOccurrence[]> {
    return this.occurrences.rows.filter((row) => scheduleIds.includes(row.scheduleId) && row.nominalDate >= since);
  }

  async #owned(owner: OwnerScope): Promise<TransferSchedule[]> {
    return (await this.schedules.find()).filter((schedule) =>
      this.accounts.rows.some((account) => account.id === schedule.sourceAccountId && ownedBy(owner, account)));
  }
}

function ownedBy(owner: OwnerScope, account: Account): boolean {
  return owner.kind === 'user'
    ? account.userId === owner.userId && account.organizationId === null
    : account.userId === null && account.organizationId === owner.organizationId;
}
