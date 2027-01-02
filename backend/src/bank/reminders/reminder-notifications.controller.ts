import { Get, Param, Patch, UseGuards } from '@nestjs/common';
import { ListReminderNotificationsQueryDto, parseInboxPage } from './dto/list-reminder-notifications-query.dto.js';
import { assertMarksRead, MarkReminderNotificationReadDto } from './dto/mark-reminder-notification-read.dto.js';
import { PersonalOnlyGuard } from './personal-only.guard.js';
import type {
  ReminderNotificationListResponse,
  ReminderNotificationResponse,
} from './reminder-notification.service.js';
import type { AccessTokenPayload } from '../../core/auth/access-token-payload.js';
import { CurrentUser } from '../../core/auth/current-user.decorator.js';
import { CacheClass } from '../../core/cache/cache-class.js';
import { CachePolicy } from '../../core/cache/cache-policy.decorator.js';
import { MinOrgRole } from '../../core/owner/min-org-role.decorator.js';
import { OrgRole } from '../../core/owner/org-role.js';
import { OwnerScopedController } from '../../core/owner/owner-scoped.decorator.js';
import { parseId } from '../../core/validation/parse-id.js';
import { StrictBody, StrictQuery } from '../../core/validation/strict-validation.pipe.js';
import { BankModuleLoader } from '../bank-module.loader.js';

/**
 * The in-app reminder inbox routes. Personal only: under `orgs/:orgId/bank/…` every caller gets
 * the uniform 404 ({@link PersonalOnlyGuard}). The list is `user-scoped`; marking read is
 * `never` cached and invalidates the owner's `/bank` subtree.
 */
@OwnerScopedController('bank')
@UseGuards(PersonalOnlyGuard)
export class ReminderNotificationsController {
  private readonly loader: BankModuleLoader;

  /**
   * @param {BankModuleLoader} loader - Loads the lazy `BankModule`.
   */
  constructor(loader: BankModuleLoader) {
    this.loader = loader;
  }

  /**
   * `GET /bank/reminder-notifications.json`.
   * @param {AccessTokenPayload} user - The authenticated user.
   * @param {ListReminderNotificationsQueryDto} query - The page.
   * @returns {Promise<ReminderNotificationListResponse>} The page of items, newest first.
   */
  @Get('reminder-notifications.json')
  async list(
    @CurrentUser() user: AccessTokenPayload,
      @StrictQuery() query: ListReminderNotificationsQueryDto,
  ): Promise<ReminderNotificationListResponse> {
    const page = parseInboxPage(query.page);
    const { reminderNotifications } = await this.loader.services();

    return reminderNotifications.list(user.sub, page);
  }

  /**
   * `PATCH /bank/reminder-notifications/:id.json`. The body is checked before the id, so an
   * invalid body is a 400 whatever the id.
   * @param {AccessTokenPayload} user - The authenticated user.
   * @param {string} rawId - The raw `:id`.
   * @param {MarkReminderNotificationReadDto} dto - `{ "read": true }`.
   * @returns {Promise<ReminderNotificationResponse>} The item, read.
   */
  @Patch('reminder-notifications/:id.json')
  @MinOrgRole(OrgRole.USER)
  @CachePolicy(CacheClass.Never)
  async markRead(
    @CurrentUser() user: AccessTokenPayload,
      @Param('id') rawId: string,
      @StrictBody() dto: MarkReminderNotificationReadDto,
  ): Promise<ReminderNotificationResponse> {
    assertMarksRead(dto);
    const id = parseId(rawId);
    const { reminderNotifications } = await this.loader.services();

    return reminderNotifications.markRead(user.sub, id);
  }
}
