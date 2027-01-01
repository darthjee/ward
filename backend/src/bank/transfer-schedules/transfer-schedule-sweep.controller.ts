import { Controller, HttpCode, HttpStatus, Post, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { Public } from '../../core/auth/public.decorator.js';
import { CacheClass } from '../../core/cache/cache-class.js';
import { InvalidatesPathsAfter } from '../../core/cache/cache-invalidation.decorator.js';
import { CachePolicy } from '../../core/cache/cache-policy.decorator.js';
import { BankModuleLoader } from '../bank-module.loader.js';
import { TransferScheduleSweepGuard } from './transfer-schedule-sweep.guard.js';
import type { TransferSweepCounts } from './transfer-schedule-sweep.service.js';
import { transferSweepInvalidation } from './transfer-sweep-invalidation.js';

/**
 * The scheduled-transfer sweep, started by an external scheduler. It takes no JWT and no body:
 * the shared secret ({@link TransferScheduleSweepGuard}) is its only authorisation, and it is not
 * owner-scoped.
 */
@Controller('bank/transfer-schedules')
export class TransferScheduleSweepController {
  private readonly loader: BankModuleLoader;

  /**
   * @param {BankModuleLoader} loader - Loads the lazy `BankModule`.
   */
  constructor(loader: BankModuleLoader) {
    this.loader = loader;
  }

  /**
   * `POST /bank/transfer-schedules/sweep.json`.
   * @param {Request} request - Receives the owners written, for the cache invalidation.
   * @returns {Promise<TransferSweepCounts>} Counts only.
   */
  @Post('sweep.json')
  @Public()
  @UseGuards(TransferScheduleSweepGuard)
  @CachePolicy(CacheClass.Never)
  @InvalidatesPathsAfter(transferSweepInvalidation)
  @HttpCode(HttpStatus.OK)
  async sweep(@Req() request: Request): Promise<TransferSweepCounts> {
    const { transferScheduleSweep } = await this.loader.services();
    const { counts, owners } = await transferScheduleSweep.sweep();

    request.invalidatedOwners = owners;

    return counts;
  }
}
