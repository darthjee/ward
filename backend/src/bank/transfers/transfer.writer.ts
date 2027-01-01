import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { EntityManager, Repository } from 'typeorm';
import { accountArchived } from '../accounts/account-conflicts.js';
import { accountNotFoundInBody, currencyMismatch } from '../body-reference-errors.js';
import type { TransferInput } from './transfer-body.js';
import { transferDescriptions } from './transfer-description.js';
import { lockTransferAccounts } from './transfer-locks.js';
import type { CreatedTransferResponse, TransferSideResponse } from './transfer-response.js';
import type { OwnerContext } from '../../core/owner/owner-context.js';
import { ownerNotFound } from '../../core/validation/parse-id.js';
import type { Account } from '../entities/account.entity.js';
import { Transaction } from '../entities/transaction.entity.js';
import { Transfer } from '../entities/transfer.entity.js';
import { mapDeadlock } from '../reconciliations/reconciliation-conflicts.js';
import { storedClassification } from '../transactions/transaction-classification.js';
import { serializeTransaction } from '../transactions/transaction-response.js';

/** The two accounts of a transfer, as re-checked under their locks. */
export interface TransferAccounts {
  source: Account;
  destination: Account;
}

/** The fields of a pair, besides its accounts. */
export type TransferPairInput = Pick<TransferInput, 'amount' | 'date' | 'description' | 'notes'>;

/** What differs between the two legs of a pair, besides their accounts. */
type LegFields = Pick<Transaction, 'amount' | 'description' | 'classification'>;

/** One written leg: its transaction and the account it lives on. */
interface TransferLeg {
  transaction: Transaction;
  account: Account;
}

/**
 * The atomic write of a transfer (lazy `BankModule`): the `bank_transfers` row
 * and its two transactions (−X on the source, +X on the destination) are
 * written in **one** DB transaction, so a failure saves none of them. Both
 * accounts are share-locked in ascending id order, and the rules a concurrent
 * request could invalidate are re-checked under those locks.
 */
@Injectable()
export class TransferWriter {
  private readonly transferRepository: Repository<Transfer>;

  /**
   * @param {Repository<Transfer>} transferRepository - The transfer repository (its manager opens the write transaction).
   */
  constructor(@InjectRepository(Transfer) transferRepository: Repository<Transfer>) {
    this.transferRepository = transferRepository;
  }

  /**
   * @param {OwnerContext} owner - The resolved owner.
   * @param {Account} source - The source account, as validated before the write
   *   (the amount was parsed in its currency).
   * @param {Account} destination - The destination account, as validated before the write.
   * @param {TransferInput} input - The validated request.
   * @returns {Promise<CreatedTransferResponse>} The new transfer with both transactions.
   * @throws {NotFoundException} The uniform 404 when the source is gone by the time of the write.
   * @throws {UnprocessableEntityException} 422 when the destination no longer qualifies, or on a currency mismatch.
   * @throws {ConflictException} 409 `ACCOUNT_ARCHIVED` (source archived meanwhile) or
   *   `CONCURRENT_UPDATE` (deadlock or lock wait timeout).
   */
  async create(owner: OwnerContext, source: Account, destination: Account, input: TransferInput): Promise<CreatedTransferResponse> {
    return mapDeadlock(() => this.transferRepository.manager.transaction(async (manager) => {
      const accounts = await this.#lockAccounts(manager, owner, source, destination.id);

      return this.writePair(manager, accounts, input);
    }));
  }

  /**
   * Writes the `bank_transfers` row and both transactions on the caller's
   * transaction. It checks nothing: the caller has locked both accounts in that
   * transaction (`lockTransferAccounts`) and applied its own rules to them.
   * @param {EntityManager} manager - The caller's transaction manager.
   * @param {TransferAccounts} accounts - The locked source and destination accounts.
   * @param {TransferPairInput} input - The amount, date and texts of the pair.
   * @returns {Promise<CreatedTransferResponse>} The new transfer with both transactions.
   */
  async writePair(
    manager: EntityManager,
    { source, destination }: TransferAccounts,
    input: TransferPairInput,
  ): Promise<CreatedTransferResponse> {
    const transfers = manager.getRepository(Transfer);
    const { id } = await transfers.save(transfers.create({}));
    const descriptions = transferDescriptions(source.name, destination.name);
    const out = await this.#writeLeg(manager, source, id, input, {
      amount: -input.amount,
      description: input.description ?? descriptions.source,
      classification: storedClassification(source.type, 'withdrawal'),
    });
    const into = await this.#writeLeg(manager, destination, id, input, {
      amount: input.amount,
      description: input.description ?? descriptions.destination,
      classification: storedClassification(destination.type, 'application'),
    });

    return { transfer: { id, source: side(id, out, into), destination: side(id, into, out) } };
  }

  async #lockAccounts(manager: EntityManager, owner: OwnerContext, expected: Account, destinationId: number): Promise<TransferAccounts> {
    const { source, destination } = await lockTransferAccounts(manager, owner, expected.id, destinationId);

    if (!source) {
      throw ownerNotFound();
    }

    if (!destination || destination.archivedAt) {
      throw accountNotFoundInBody();
    }

    if (source.currency !== expected.currency || destination.currency !== expected.currency) {
      throw currencyMismatch();
    }

    if (source.archivedAt) {
      throw accountArchived();
    }

    return { source, destination };
  }

  async #writeLeg(
    manager: EntityManager,
    account: Account,
    transferId: number,
    input: TransferPairInput,
    { amount, description, classification }: LegFields,
  ): Promise<TransferLeg> {
    const transactions = manager.getRepository(Transaction);
    const transaction = await transactions.save(transactions.create({
      accountId: account.id,
      date: input.date,
      amount,
      description,
      notes: input.notes,
      classification,
      sentToAccountantAt: null,
      transferId,
    }));

    return { transaction, account };
  }
}

// The response of one leg: a just-written row is on no statement and no bill payment references it,
// and both accounts were re-checked as active under the locks.
function side(transferId: number, own: TransferLeg, other: TransferLeg): TransferSideResponse {
  return {
    ...serializeTransaction(own.transaction, own.account, false, null, null),
    transfer: {
      id: transferId,
      schedule_id: null,
      counterpart: {
        transaction_id: other.transaction.id,
        account_id: other.account.id,
        account_name: other.account.name,
        account_type: other.account.type,
        account_archived: false,
        cleared: false,
      },
    },
  };
}
