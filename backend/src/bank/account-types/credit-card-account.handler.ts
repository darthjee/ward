import { BadRequestException, Injectable } from '@nestjs/common';
import { In, type EntityManager } from 'typeorm';
import type { AccountTypeHandler } from './account-type-handler.js';
import {
  assertCreditCardPairs,
  creditCardStateOf,
  defaultCreditCardState,
  mergeCreditCardState,
  serializeCreditCardState,
  type CreditCardResponse,
  type CreditCardState,
} from './credit-card-details.js';
import type { WithPayingAccount } from './schedule-fields.js';
import { withPayingAccounts } from '../accounts/account-refs.js';
import type { CreditCardDetailsDto } from './dto/credit-card-details.dto.js';
import type { Account } from '../entities/account.entity.js';
import { CreditCardDetails } from '../entities/credit-card-details.entity.js';
import { todayUtc } from '../ledger-date.js';

/**
 * Handler of `credit_card` accounts: a revolving account with the regular
 * ledger plus a 1:1 `bank_credit_card_details` row, which every card has
 * (created with defaults when the body sends no `credit_card` object). Its
 * opening balance is always 0. PATCH merges the sent `credit_card` fields
 * onto the stored row and checks the paired rule on the merged result.
 */
@Injectable()
export class CreditCardAccountHandler implements AccountTypeHandler {
  readonly type = 'credit_card';
  readonly carriesLedger = true;
  readonly hasSchedule = true;

  /**
   * A card always starts empty: its opening balance must be 0.
   * @param {Account} account - The account with the request applied.
   * @returns {void}
   * @throws {BadRequestException} When `openingBalance` is not 0.
   */
  validateAccount(account: Account): void {
    if (account.openingBalance !== 0n) {
      throw new BadRequestException('opening_balance must be 0 on credit_card accounts');
    }
  }

  /**
   * @param {unknown} nested - The validated `credit_card` object, if any.
   * @returns {CreditCardState} The details to insert.
   * @throws {BadRequestException} When the paired rule is broken.
   */
  validateCreate(nested: unknown): CreditCardState {
    return this.#merge(defaultCreditCardState(), nested);
  }

  /**
   * @param {unknown} nested - The validated `credit_card` object, if any.
   * @param {unknown} stored - The stored details row, if any.
   * @returns {CreditCardState} The merged details to save.
   * @throws {BadRequestException} When the paired rule is broken on the merged result.
   */
  validateUpdate(nested: unknown, stored: unknown): CreditCardState {
    return this.#merge(creditCardStateOf(stored as CreditCardState | undefined), nested);
  }

  /**
   * Loads the details rows in one query, plus one for their default paying
   * accounts' names (no N+1).
   * @param {number[]} accountIds - The card accounts.
   * @param {EntityManager} manager - The entity manager.
   * @returns {Promise<Map<number, unknown>>} The rows keyed by account id.
   */
  async loadDetails(accountIds: number[], manager: EntityManager): Promise<Map<number, unknown>> {
    if (accountIds.length === 0) {
      return new Map();
    }

    const rows = await manager.getRepository(CreditCardDetails).find({ where: { accountId: In(accountIds) } });

    return new Map((await withPayingAccounts(rows, manager)).map((row) => [row.accountId, row]));
  }

  /**
   * Inserts or updates the account's details row (always one, with defaults
   * when no `credit_card` object was sent).
   * @param {Account} account - The saved account.
   * @param {unknown} prepared - The {@link CreditCardState} returned by the validate step.
   * @param {EntityManager} manager - The transactional entity manager.
   * @returns {Promise<void>}
   */
  async saveDetails(account: Account, prepared: unknown, manager: EntityManager): Promise<void> {
    const state = creditCardStateOf(prepared as CreditCardState | undefined);

    await manager.getRepository(CreditCardDetails).save({ ...state, accountId: account.id });
  }

  /**
   * @param {unknown} details - The loaded row, if any.
   * @returns {CreditCardResponse} The nested `credit_card` object.
   */
  serialize(details: unknown): CreditCardResponse {
    const loaded = details as (CreditCardState & WithPayingAccount) | undefined;

    return serializeCreditCardState(creditCardStateOf(loaded), loaded?.payingAccount ?? null);
  }

  #merge(base: CreditCardState, nested: unknown): CreditCardState {
    const merged = nested === undefined ? base : mergeCreditCardState(base, nested as CreditCardDetailsDto, todayUtc(new Date()));
    assertCreditCardPairs(merged);

    return merged;
  }
}
