import { Injectable } from '@nestjs/common';
import type { ReminderSweepService } from './reminder-sweep.service.js';
import { LazyModuleLoaderService } from '../../core/lazy-module-loader.service.js';

/**
 * Resident helper loading the lazy `BankReminderSweepModule` on the first authorised sweep,
 * through a dynamic `import()` (see `BankModuleLoader`).
 */
@Injectable()
export class ReminderSweepLoader {
  private readonly lazyModuleLoader: LazyModuleLoaderService;

  /**
   * @param {LazyModuleLoaderService} lazyModuleLoader - Core's lazy-module wrapper.
   */
  constructor(lazyModuleLoader: LazyModuleLoaderService) {
    this.lazyModuleLoader = lazyModuleLoader;
  }

  /**
   * @returns {Promise<ReminderSweepService>} The sweep service, loading its module first when needed.
   */
  async service(): Promise<ReminderSweepService> {
    const sweep = await import('./reminder-sweep.module.js');
    const moduleRef = await this.lazyModuleLoader.loadOnFirstRequest(() => sweep.BankReminderSweepModule);

    return moduleRef.get(sweep.ReminderSweepService);
  }
}
