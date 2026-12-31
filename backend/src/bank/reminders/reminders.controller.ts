import { Get, Patch, UseGuards } from '@nestjs/common';
import { UpdateReminderPreferenceDto } from './dto/update-reminder-preference.dto.js';
import { PersonalOnlyGuard } from './personal-only.guard.js';
import type { ReminderPreferenceResponse } from './reminder-preference.service.js';
import type { AccessTokenPayload } from '../../core/auth/access-token-payload.js';
import { CurrentUser } from '../../core/auth/current-user.decorator.js';
import { CacheClass } from '../../core/cache/cache-class.js';
import { CachePolicy } from '../../core/cache/cache-policy.decorator.js';
import { MinOrgRole } from '../../core/owner/min-org-role.decorator.js';
import { OrgRole } from '../../core/owner/org-role.js';
import { OwnerScopedController } from '../../core/owner/owner-scoped.decorator.js';
import { StrictBody } from '../../core/validation/strict-validation.pipe.js';
import { BankModuleLoader } from '../bank-module.loader.js';

/**
 * The bill-reminder preference routes. Personal only: under `orgs/:orgId/bank/…` every caller
 * gets the uniform 404 ({@link PersonalOnlyGuard}). The read is `user-scoped`; the write is
 * `never` cached and invalidates the owner's `/bank` subtree.
 */
@OwnerScopedController('bank')
@UseGuards(PersonalOnlyGuard)
export class RemindersController {
  private readonly loader: BankModuleLoader;

  /**
   * @param {BankModuleLoader} loader - Loads the lazy `BankModule`.
   */
  constructor(loader: BankModuleLoader) {
    this.loader = loader;
  }

  /**
   * `GET /bank/reminders.json`.
   * @param {AccessTokenPayload} user - The authenticated user.
   * @returns {Promise<ReminderPreferenceResponse>} The preference, or the defaults.
   */
  @Get('reminders.json')
  async show(@CurrentUser() user: AccessTokenPayload): Promise<ReminderPreferenceResponse> {
    const { reminders } = await this.loader.services();

    return reminders.get(user.sub);
  }

  /**
   * `PATCH /bank/reminders.json`.
   * @param {AccessTokenPayload} user - The authenticated user.
   * @param {UpdateReminderPreferenceDto} dto - The fields to change.
   * @returns {Promise<ReminderPreferenceResponse>} The preference after the change.
   */
  @Patch('reminders.json')
  @MinOrgRole(OrgRole.USER)
  @CachePolicy(CacheClass.Never)
  async update(
    @CurrentUser() user: AccessTokenPayload,
      @StrictBody() dto: UpdateReminderPreferenceDto,
  ): Promise<ReminderPreferenceResponse> {
    const { reminders } = await this.loader.services();

    return reminders.update(user.sub, dto);
  }
}
