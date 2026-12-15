import { Delete, HttpCode, HttpStatus, Param, Post } from '@nestjs/common';
import { LinkTransferDto } from './dto/link-transfer.dto.js';
import { CacheClass } from '../../core/cache/cache-class.js';
import { CachePolicy } from '../../core/cache/cache-policy.decorator.js';
import { CurrentOwner } from '../../core/owner/current-owner.decorator.js';
import { MinOrgRole } from '../../core/owner/min-org-role.decorator.js';
import { OrgRole } from '../../core/owner/org-role.js';
import type { OwnerContext } from '../../core/owner/owner-context.js';
import { OwnerScopedController } from '../../core/owner/owner-scoped.decorator.js';
import { parseId } from '../../core/validation/parse-id.js';
import { StrictBody } from '../../core/validation/strict-validation.pipe.js';
import { BankModuleLoader } from '../bank-module.loader.js';
import type { CreatedTransferResponse } from '../transfers/transfer-response.js';

/** The transfer sub-resource of a transaction. */
const TRANSFER_PATH = 'accounts/:accountId/transactions/:transactionId/transfer.json';

/**
 * Link / unlink an existing transaction as one side of a transfer, mounted under `bank/…` and
 * `orgs/:orgId/bank/…`. Thin: parses the path ids (malformed → uniform 404), loads the lazy
 * `BankModule` and delegates to its `TransferService`. Both writes are `never` cached and
 * invalidate the owner's subtree (class-level, from `@OwnerScopedController`). Bodies only
 * through `@StrictBody()`, never logged.
 */
@OwnerScopedController('bank')
export class TransferLinksController {
  private readonly loader: BankModuleLoader;

  /**
   * @param {BankModuleLoader} loader - Loads the lazy `BankModule`.
   */
  constructor(loader: BankModuleLoader) {
    this.loader = loader;
  }

  /**
   * `POST <base>/accounts/:accountId/transactions/:transactionId/transfer.json`. 201 with both sides.
   * @param {OwnerContext} owner - The resolved owner.
   * @param {string} rawAccountId - The raw `:accountId`.
   * @param {string} rawTransactionId - The raw `:transactionId` (the path row).
   * @param {LinkTransferDto} dto - The counterpart to link with.
   * @returns {Promise<CreatedTransferResponse>} The new transfer.
   */
  @Post(TRANSFER_PATH)
  @MinOrgRole(OrgRole.USER)
  @CachePolicy(CacheClass.Never)
  @HttpCode(HttpStatus.CREATED)
  async link(
    @CurrentOwner() owner: OwnerContext,
      @Param('accountId') rawAccountId: string,
      @Param('transactionId') rawTransactionId: string,
      @StrictBody() dto: LinkTransferDto,
  ): Promise<CreatedTransferResponse> {
    const accountId = parseId(rawAccountId);
    const transactionId = parseId(rawTransactionId);
    const { transfers } = await this.loader.services();

    return transfers.link(owner, accountId, transactionId, dto);
  }

  /**
   * `DELETE <base>/accounts/:accountId/transactions/:transactionId/transfer.json`. 204, empty body.
   * @param {OwnerContext} owner - The resolved owner.
   * @param {string} rawAccountId - The raw `:accountId`.
   * @param {string} rawTransactionId - The raw `:transactionId` (either side of the transfer).
   * @returns {Promise<void>}
   */
  @Delete(TRANSFER_PATH)
  @MinOrgRole(OrgRole.USER)
  @CachePolicy(CacheClass.Never)
  @HttpCode(HttpStatus.NO_CONTENT)
  async unlink(
    @CurrentOwner() owner: OwnerContext,
      @Param('accountId') rawAccountId: string,
      @Param('transactionId') rawTransactionId: string,
  ): Promise<void> {
    const accountId = parseId(rawAccountId);
    const transactionId = parseId(rawTransactionId);
    const { transfers } = await this.loader.services();

    await transfers.unlink(owner, accountId, transactionId);
  }
}
