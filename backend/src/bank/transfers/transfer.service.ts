import { Injectable } from '@nestjs/common';
import { accountArchived } from '../accounts/account-conflicts.js';
import { AccountService } from '../accounts/account.service.js';
import { transferSameAccount } from '../body-reference-errors.js';
import type { CreateTransferDto } from './dto/create-transfer.dto.js';
import { transferInput } from './transfer-body.js';
import { TRANSFER_ACCOUNT_TYPES, TransferDestinationResolver } from './transfer-destination.resolver.js';
import type { CreatedTransferResponse } from './transfer-response.js';
import { TransferWriter } from './transfer.writer.js';
import type { OwnerContext } from '../../core/owner/owner-context.js';
import { ownerNotFound } from '../../core/validation/parse-id.js';
import type { Account } from '../entities/account.entity.js';
import type { LinkTransferDto } from '../transfer-links/dto/link-transfer.dto.js';
import { TransferLinkWriter } from '../transfer-links/transfer-link.writer.js';

/**
 * Transfers between two accounts of the same owner (lazy `BankModule`), checked
 * in the order 404 (source) → 400 (body) → 422 (destination) → 409 (source
 * archived). The locked write lives in {@link TransferWriter}; linking two
 * existing rows (and unlinking them) in {@link TransferLinkWriter}.
 */
@Injectable()
export class TransferService {
  private readonly accounts: AccountService;
  private readonly destinations: TransferDestinationResolver;
  private readonly writer: TransferWriter;
  private readonly linkWriter: TransferLinkWriter;

  /**
   * @param {AccountService} accounts - Owner-scoped account lookups.
   * @param {TransferDestinationResolver} destinations - Validates the destination account.
   * @param {TransferWriter} writer - The atomic write.
   * @param {TransferLinkWriter} linkWriter - The locked link and unlink of existing rows.
   */
  constructor(
    accounts: AccountService,
    destinations: TransferDestinationResolver,
    writer: TransferWriter,
    linkWriter: TransferLinkWriter,
  ) {
    this.accounts = accounts;
    this.destinations = destinations;
    this.writer = writer;
    this.linkWriter = linkWriter;
  }

  /**
   * @param {OwnerContext} owner - The resolved owner.
   * @param {number} sourceId - The source (path) account id.
   * @param {CreateTransferDto} dto - The validated body.
   * @returns {Promise<CreatedTransferResponse>} The new transfer with both transactions.
   * @throws {NotFoundException} The uniform 404 when the source is not owned or is a `provider_expense` account.
   * @throws {BadRequestException} For an invalid amount in the source's currency.
   * @throws {UnprocessableEntityException} 422 `TRANSFER_SAME_ACCOUNT`, `ACCOUNT_NOT_FOUND` or `CURRENCY_MISMATCH`.
   * @throws {ConflictException} 409 `ACCOUNT_ARCHIVED` or `CONCURRENT_UPDATE`.
   */
  async create(owner: OwnerContext, sourceId: number, dto: CreateTransferDto): Promise<CreatedTransferResponse> {
    const source = await this.#source(owner, sourceId);
    const input = transferInput(dto, source.currency);

    if (input.destinationId === source.id) {
      throw transferSameAccount();
    }

    const destination = await this.destinations.resolve(owner, input.destinationId, source.currency);

    if (source.archivedAt) {
      throw accountArchived();
    }

    return this.writer.create(owner, source, destination, input);
  }

  /**
   * Links the path row to an existing counterpart row as one transfer.
   * @param {OwnerContext} owner - The resolved owner.
   * @param {number} accountId - The path account id.
   * @param {number} transactionId - The path transaction id.
   * @param {LinkTransferDto} dto - The validated body.
   * @returns {Promise<CreatedTransferResponse>} The new transfer with both transactions.
   * @throws {NotFoundException} The uniform 404 for the path account or row.
   * @throws {UnprocessableEntityException} 422 `TRANSACTION_NOT_FOUND`, `TRANSFER_SAME_ACCOUNT`,
   *   `CURRENCY_MISMATCH` or `TRANSFER_AMOUNT_MISMATCH`.
   * @throws {ConflictException} 409 `ACCOUNT_ARCHIVED`, `TRANSACTION_NOT_LINKABLE` or `CONCURRENT_UPDATE`.
   */
  async link(owner: OwnerContext, accountId: number, transactionId: number, dto: LinkTransferDto): Promise<CreatedTransferResponse> {
    return this.linkWriter.link(owner, accountId, transactionId, dto.counterpart_transaction_id);
  }

  /**
   * Unlinks the transfer the path row is one side of, keeping both rows.
   * @param {OwnerContext} owner - The resolved owner.
   * @param {number} accountId - The path account id.
   * @param {number} transactionId - The path transaction id.
   * @returns {Promise<void>}
   * @throws {NotFoundException} The uniform 404 when a part of the transfer is not found.
   * @throws {ConflictException} 409 `TRANSACTION_NOT_LINKABLE`, `TRANSACTION_NOT_LINKED` or `CONCURRENT_UPDATE`.
   */
  async unlink(owner: OwnerContext, accountId: number, transactionId: number): Promise<void> {
    await this.linkWriter.unlink(owner, accountId, transactionId);
  }

  // Every account type carries a ledger, so the allowed types are checked explicitly.
  async #source(owner: OwnerContext, accountId: number): Promise<Account> {
    const account = await this.accounts.findOwned(owner, accountId);

    if (!TRANSFER_ACCOUNT_TYPES.includes(account.type)) {
      throw ownerNotFound();
    }

    return account;
  }
}
