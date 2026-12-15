import { HttpCode, HttpStatus, Param, Post } from '@nestjs/common';
import { BankModuleLoader } from '../bank-module.loader.js';
import { CreateTransferDto } from './dto/create-transfer.dto.js';
import type { CreatedTransferResponse } from './transfer-response.js';
import { CacheClass } from '../../core/cache/cache-class.js';
import { CachePolicy } from '../../core/cache/cache-policy.decorator.js';
import { CurrentOwner } from '../../core/owner/current-owner.decorator.js';
import { MinOrgRole } from '../../core/owner/min-org-role.decorator.js';
import { OrgRole } from '../../core/owner/org-role.js';
import type { OwnerContext } from '../../core/owner/owner-context.js';
import { OwnerScopedController } from '../../core/owner/owner-scoped.decorator.js';
import { parseId } from '../../core/validation/parse-id.js';
import { StrictBody } from '../../core/validation/strict-validation.pipe.js';

/**
 * The transfer route, mounted under `bank/…` and `orgs/:orgId/bank/…`. Thin:
 * parses the source account id (malformed → uniform 404), loads the lazy
 * `BankModule` and delegates to its `TransferService`. The write is `never`
 * cached. Bodies only through `@StrictBody()`, never logged.
 */
@OwnerScopedController('bank')
export class TransfersController {
  private readonly loader: BankModuleLoader;

  /**
   * @param {BankModuleLoader} loader - Loads the lazy `BankModule`.
   */
  constructor(loader: BankModuleLoader) {
    this.loader = loader;
  }

  /**
   * `POST <base>/accounts/:accountId/transfers.json`. 201 with both transactions.
   * @param {OwnerContext} owner - The resolved owner.
   * @param {string} rawAccountId - The raw `:accountId` (the source account).
   * @param {CreateTransferDto} dto - The transfer fields.
   * @returns {Promise<CreatedTransferResponse>} The created transfer.
   */
  @Post('accounts/:accountId/transfers.json')
  @MinOrgRole(OrgRole.USER)
  @CachePolicy(CacheClass.Never)
  @HttpCode(HttpStatus.CREATED)
  async create(
    @CurrentOwner() owner: OwnerContext,
      @Param('accountId') rawAccountId: string,
      @StrictBody() dto: CreateTransferDto,
  ): Promise<CreatedTransferResponse> {
    const accountId = parseId(rawAccountId);
    const { transfers } = await this.loader.services();

    return transfers.create(owner, accountId, dto);
  }
}
