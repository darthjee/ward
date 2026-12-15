import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { EntityManager, Repository } from 'typeorm';
import type { OwnerContext } from '../../core/owner/owner-context.js';
import { accountOwnerWhere } from '../account-fields.js';
import { currencyMismatch, transactionNotFoundInBody, transferSameAccount } from '../body-reference-errors.js';
import { Account } from '../entities/account.entity.js';
import { Transaction } from '../entities/transaction.entity.js';
import { lockAccount } from '../reconciliations/reconciliation-guards.js';
import { TRANSFER_ACCOUNT_TYPES } from '../transfers/transfer-destination.resolver.js';

/** Where a transaction lives: its id and its account id. */
export interface TransactionRef {
  id: number;
  accountId: number;
}

/** The two accounts of a link, as read under their locks. */
export interface LockedLinkAccounts {
  /** The path account, locked `FOR UPDATE`. */
  path: Account;
  /** The counterpart's account, share-locked; `null` when not (or no longer) the owner's. */
  counterpart: Account | null;
}

/**
 * Resolves the counterpart of a link (`counterpart_transaction_id`) in three
 * moves, so the writer keeps the transfer lock order (accounts in ascending
 * id, then the `bank_transfers` row, then the transaction rows):
 *
 * 1. `locate` — an unlocked, **owner-scoped** pre-read of the counterpart's
 *    account id, made before (outside) the write transaction, so another
 *    owner's counterpart is rejected before any lock is taken (no foreign
 *    account row is ever locked, no lock-wait oracle);
 * 2. `lockAccounts` — both accounts locked in ascending account id order;
 * 3. `check` — the rules applied to the **locked** counterpart account.
 *
 * Every miss (unknown row, another owner or context, `provider_expense` or
 * archived account) answers the identical 422 `TRANSACTION_NOT_FOUND`.
 */
@Injectable()
export class CounterpartTransactionResolver {
  private readonly transactionRepository: Repository<Transaction>;

  /**
   * @param {Repository<Transaction>} transactionRepository - The transaction repository (unlocked pre-read).
   */
  constructor(@InjectRepository(Transaction) transactionRepository: Repository<Transaction>) {
    this.transactionRepository = transactionRepository;
  }

  /**
   * Reads where the counterpart lives, without a lock but owner-scoped: the row's account must be
   * the owner's (the owner is checked again on its locked account).
   * @param {OwnerContext} owner - The resolved owner.
   * @param {number} counterpartId - The body's counterpart transaction id.
   * @returns {Promise<TransactionRef>} The counterpart's id and account id.
   * @throws {UnprocessableEntityException} 422 "transaction not found" when the row does not exist
   *   or its account is not the owner's.
   */
  async locate(owner: OwnerContext, counterpartId: number): Promise<TransactionRef> {
    const row = await this.transactionRepository.findOneBy({ id: counterpartId });
    const account = row && await this.transactionRepository.manager.getRepository(Account)
      .findOneBy({ ...accountOwnerWhere(owner), id: row.accountId });

    if (!row || !account) {
      throw transactionNotFoundInBody();
    }

    return { id: row.id, accountId: row.accountId };
  }

  /**
   * Locks the path account (`FOR UPDATE`) and the counterpart's account
   * (`pessimistic_read`, owner-scoped) in **ascending account id order**; a
   * single account (same-account link) is locked once.
   * @param {EntityManager} manager - The write transaction's manager.
   * @param {OwnerContext} owner - The resolved owner.
   * @param {number} pathAccountId - The path account id.
   * @param {number} counterpartAccountId - The counterpart's account id.
   * @returns {Promise<LockedLinkAccounts>} The locked accounts.
   * @throws {NotFoundException} The uniform 404 when the path account is not the owner's.
   */
  async lockAccounts(
    manager: EntityManager,
    owner: OwnerContext,
    pathAccountId: number,
    counterpartAccountId: number,
  ): Promise<LockedLinkAccounts> {
    let path: Account | undefined;
    let counterpart: Account | null = null;

    for (const id of [...new Set([pathAccountId, counterpartAccountId])].sort((a, b) => a - b)) {
      if (id === pathAccountId) {
        path = await lockAccount(manager, owner, id);
      } else {
        counterpart = await manager.getRepository(Account).findOne({
          where: { ...accountOwnerWhere(owner), id },
          lock: { mode: 'pessimistic_read' },
        });
      }
    }

    const locked = path as Account;

    return { path: locked, counterpart: counterpartAccountId === pathAccountId ? locked : counterpart };
  }

  /**
   * Applies the counterpart rules to the locked accounts.
   * @param {Account} pathAccount - The locked path account.
   * @param {Account | null} counterpartAccount - The locked counterpart account (`null` when not the owner's).
   * @returns {Account} The counterpart account.
   * @throws {UnprocessableEntityException} 422 `TRANSFER_SAME_ACCOUNT`, `TRANSACTION_NOT_FOUND`
   *   (not the owner's, archived, not a transfer type) or `CURRENCY_MISMATCH`.
   */
  check(pathAccount: Account, counterpartAccount: Account | null): Account {
    if (counterpartAccount?.id === pathAccount.id) {
      throw transferSameAccount();
    }

    if (!counterpartAccount || counterpartAccount.archivedAt || !TRANSFER_ACCOUNT_TYPES.includes(counterpartAccount.type)) {
      throw transactionNotFoundInBody();
    }

    if (counterpartAccount.currency !== pathAccount.currency) {
      throw currencyMismatch();
    }

    return counterpartAccount;
  }
}
