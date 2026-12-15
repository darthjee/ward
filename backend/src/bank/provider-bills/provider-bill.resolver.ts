import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, type EntityManager, type Repository } from 'typeorm';
import type { OwnerContext } from '../../core/owner/owner-context.js';
import { ownerNotFound } from '../../core/validation/parse-id.js';
import { accountOwnerWhere } from '../account-fields.js';
import { accountArchived } from '../accounts/account-conflicts.js';
import { PROVIDER_TYPE } from '../bills/bill-schedule.js';
import { Account } from '../entities/account.entity.js';
import { ProviderBill } from '../entities/provider-bill.entity.js';

/** A provider bill and its owned provider-expense account (active for writes; archived allowed for reads). */
export interface ResolvedProviderBill {
  bill: ProviderBill;
  provider: Account;
}

/** How {@link ProviderBillResolver#resolve} / `peek` treat an archived provider. */
export interface BillResolveOptions {
  /** Resolve the bill of an archived provider too (default: the uniform 404). */
  allowArchived?: boolean;
}

/** How {@link ProviderBillResolver#provider} treats an archived account. */
export interface ProviderResolveOptions {
  /** Return an archived provider instead of answering 409 `ACCOUNT_ARCHIVED`. */
  allowArchived?: boolean;
  /** Builds the error for an unknown / foreign / non-provider account (default: the uniform 404). */
  notFound?: () => Error;
}

/**
 * Resolves provider bills and providers owner-scoped (see
 * `docs/agents/specs/split-provider/security.md`). A bill has no owner column:
 * it is reached only through an owned `provider_expense` account (active for
 * writes; archived allowed for reads via `allowArchived`), so every miss
 * answers the same uniform 404.
 */
@Injectable()
export class ProviderBillResolver {
  private readonly billRepository: Repository<ProviderBill>;
  private readonly accountRepository: Repository<Account>;

  /**
   * @param {Repository<ProviderBill>} billRepository - The bill repository.
   * @param {Repository<Account>} accountRepository - The account repository.
   */
  constructor(
    @InjectRepository(ProviderBill) billRepository: Repository<ProviderBill>,
    @InjectRepository(Account) accountRepository: Repository<Account>,
  ) {
    this.billRepository = billRepository;
    this.accountRepository = accountRepository;
  }

  /**
   * Loads a bill of any kind and its provider (owned, `provider_expense`; not archived
   * unless `allowArchived`, which read-only callers pass).
   * The ownership check always runs on an unlocked read; only an owned bill is then
   * re-read with `FOR UPDATE` (when a manager is given), so a caller can never lock
   * another tenant's row.
   * @param {OwnerContext} owner - The resolved owner.
   * @param {number} id - The bill id.
   * @param {EntityManager} [manager] - A transactional manager: the owned bill row is then locked `FOR UPDATE`.
   * @param {BillResolveOptions} [options] - `allowArchived` also resolves a bill of an archived provider.
   * @returns {Promise<ResolvedProviderBill>} The bill and its provider.
   * @throws {NotFoundException} The uniform 404.
   */
  async resolve(owner: OwnerContext, id: number, manager?: EntityManager, options: BillResolveOptions = {}): Promise<ResolvedProviderBill> {
    const resolved = await this.peek(owner, id, manager, options);

    if (!manager) {
      return resolved;
    }

    const bill = await manager.getRepository(ProviderBill).findOne({ where: { id, providerAccountId: resolved.provider.id }, lock: { mode: 'pessimistic_write' } });

    if (!bill) {
      throw ownerNotFound();
    }

    return { bill, provider: resolved.provider };
  }

  /**
   * Like {@link resolve} but never locks: lets a writer take the provider lock
   * before the bill lock (the provider-first lock order).
   * @param {OwnerContext} owner - The resolved owner.
   * @param {number} id - The bill id.
   * @param {EntityManager} [manager] - A transactional manager to read through.
   * @param {BillResolveOptions} [options] - `allowArchived` also resolves a bill of an archived provider.
   * @returns {Promise<ResolvedProviderBill>} The bill and its provider.
   * @throws {NotFoundException} The uniform 404.
   */
  async peek(owner: OwnerContext, id: number, manager?: EntityManager, options: BillResolveOptions = {}): Promise<ResolvedProviderBill> {
    const bills = manager ? manager.getRepository(ProviderBill) : this.billRepository;
    const accounts = manager ? manager.getRepository(Account) : this.accountRepository;
    const bill = await bills.findOneBy({ id });
    const provider = bill
      ? await accounts.findOneBy({
        ...accountOwnerWhere(owner),
        id: bill.providerAccountId,
        type: PROVIDER_TYPE,
        ...options.allowArchived ? {} : { archivedAt: IsNull() },
      })
      : null;

    if (!bill || !provider) {
      throw ownerNotFound();
    }

    return { bill, provider };
  }

  /**
   * Resolves a provider account id (the nested path `:accountId`, or a move target).
   * @param {OwnerContext} owner - The resolved owner.
   * @param {number} accountId - The account id.
   * @param {ProviderResolveOptions} [options] - Archived handling and the not-found error.
   * @param {EntityManager} [manager] - A transactional manager, when inside one.
   * @returns {Promise<Account>} The provider account.
   * @throws {Error} The uniform 404 (or `options.notFound()`) for an unknown, foreign,
   *   other-context or non-provider account.
   * @throws {ConflictException} 409 `ACCOUNT_ARCHIVED` for an archived account, unless allowed.
   */
  async provider(
    owner: OwnerContext,
    accountId: number,
    options: ProviderResolveOptions = {},
    manager?: EntityManager,
  ): Promise<Account> {
    const accounts = manager ? manager.getRepository(Account) : this.accountRepository;
    const account = await accounts.findOneBy({ ...accountOwnerWhere(owner), id: accountId, type: PROVIDER_TYPE });

    if (!account) {
      throw options.notFound ? options.notFound() : ownerNotFound();
    }

    if (account.archivedAt !== null && !options.allowArchived) {
      throw accountArchived();
    }

    return account;
  }
}
