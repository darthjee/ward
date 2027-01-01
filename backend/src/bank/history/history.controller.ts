import { Get, Param } from '@nestjs/common';
import { HistoryQueryDto } from './dto/history-query.dto.js';
import type { HistoryResponse } from './history-response.js';
import { CacheClass } from '../../core/cache/cache-class.js';
import { CachePolicy } from '../../core/cache/cache-policy.decorator.js';
import { CurrentOwner } from '../../core/owner/current-owner.decorator.js';
import type { OwnerContext } from '../../core/owner/owner-context.js';
import { OwnerScopedController } from '../../core/owner/owner-scoped.decorator.js';
import { parseId } from '../../core/validation/parse-id.js';
import { StrictQuery } from '../../core/validation/strict-validation.pipe.js';
import { BankModuleLoader } from '../bank-module.loader.js';

/**
 * The investment history route, mounted under `bank/…` and `orgs/:orgId/bank/…`. Thin: binds the
 * query (invalid → 400), parses the id (malformed → uniform 404), loads the lazy `BankModule`
 * and delegates to its `HistoryService`. `user-scoped`; nothing is logged.
 */
@OwnerScopedController('bank')
export class HistoryController {
  private readonly loader: BankModuleLoader;

  /**
   * @param {BankModuleLoader} loader - Loads the lazy `BankModule`.
   */
  constructor(loader: BankModuleLoader) {
    this.loader = loader;
  }

  /**
   * `GET <base>/accounts/:accountId/history.json?from=&to=`.
   * @param {OwnerContext} owner - The resolved owner.
   * @param {string} rawAccountId - The raw `:accountId`.
   * @param {HistoryQueryDto} query - The optional date range.
   * @returns {Promise<HistoryResponse>} The history.
   */
  @Get('accounts/:accountId/history.json')
  @CachePolicy(CacheClass.UserScoped)
  async find(
    @CurrentOwner() owner: OwnerContext,
      @Param('accountId') rawAccountId: string,
      @StrictQuery() query: HistoryQueryDto,
  ): Promise<HistoryResponse> {
    const accountId = parseId(rawAccountId);
    const { history } = await this.loader.services();

    return history.find(owner, accountId, query);
  }
}
