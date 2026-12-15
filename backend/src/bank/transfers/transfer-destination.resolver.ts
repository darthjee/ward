import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, IsNull, type EntityManager, type Repository } from 'typeorm';
import type { OwnerContext } from '../../core/owner/owner-context.js';
import { accountOwnerWhere } from '../account-fields.js';
import { accountNotFoundInBody, currencyMismatch } from '../body-reference-errors.js';
import { Account } from '../entities/account.entity.js';

/** The account types a transfer may move money between (never `provider_expense`). */
export const TRANSFER_ACCOUNT_TYPES: readonly string[] = ['regular', 'debt', 'investment'];

/**
 * Resolves the destination of a transfer (`destination_account_id`): a
 * non-archived account of the same owner, of an allowed type and of the
 * source's currency.
 */
@Injectable()
export class TransferDestinationResolver {
  private readonly accountRepository: Repository<Account>;

  /**
   * @param {Repository<Account>} accountRepository - The account repository.
   */
  constructor(@InjectRepository(Account) accountRepository: Repository<Account>) {
    this.accountRepository = accountRepository;
  }

  /**
   * @param {OwnerContext} owner - The resolved owner.
   * @param {number} id - The body's destination account id.
   * @param {string} currency - The source account's currency.
   * @param {EntityManager} [manager] - A transactional manager, when inside one:
   *   the account row is then share-locked (`pessimistic_read`) until the
   *   transaction ends.
   * @returns {Promise<Account>} The destination account.
   * @throws {UnprocessableEntityException} 422 "account not found" (unknown,
   *   another owner or context, `provider_expense`, archived) or "currency mismatch".
   */
  async resolve(owner: OwnerContext, id: number, currency: string, manager?: EntityManager): Promise<Account> {
    const where = { ...accountOwnerWhere(owner), id, type: In([...TRANSFER_ACCOUNT_TYPES]), archivedAt: IsNull() };
    const account = manager
      ? await manager.getRepository(Account).findOne({ where, lock: { mode: 'pessimistic_read' } })
      : await this.accountRepository.findOneBy(where);

    if (!account) {
      throw accountNotFoundInBody();
    }

    if (account.currency !== currency) {
      throw currencyMismatch();
    }

    return account;
  }
}
