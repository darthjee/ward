import { Controller, HttpCode, HttpStatus, Post, UseGuards } from '@nestjs/common';
import { ReminderSweepGuard } from './reminder-sweep.guard.js';
import { ReminderSweepLoader } from './reminder-sweep.loader.js';
import type { ReminderSweepResult } from './reminder-sweep.service.js';
import { Public } from '../../core/auth/public.decorator.js';
import { CacheClass } from '../../core/cache/cache-class.js';
import { NoCacheInvalidation } from '../../core/cache/cache-invalidation.decorator.js';
import { CachePolicy } from '../../core/cache/cache-policy.decorator.js';

/**
 * The reminder sweep, started by an external scheduler. It takes no JWT and no body: the
 * shared secret ({@link ReminderSweepGuard}) is its only authorisation, and it is not
 * owner-scoped.
 */
@Controller('bank/reminders')
export class ReminderSweepController {
  private readonly loader: ReminderSweepLoader;

  /**
   * @param {ReminderSweepLoader} loader - Loads the lazy sweep module.
   */
  constructor(loader: ReminderSweepLoader) {
    this.loader = loader;
  }

  /**
   * `POST /bank/reminders/sweep.json`.
   * @returns {Promise<ReminderSweepResult>} Counts only.
   */
  @Post('sweep.json')
  @Public()
  @UseGuards(ReminderSweepGuard)
  @CachePolicy(CacheClass.Never)
  @NoCacheInvalidation()
  @HttpCode(HttpStatus.OK)
  async sweep(): Promise<ReminderSweepResult> {
    const sweeper = await this.loader.service();

    return sweeper.sweep();
  }
}
