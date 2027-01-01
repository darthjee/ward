import { Get, Param, Post, Query } from '@nestjs/common';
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
import { parsePage } from '../pagination.js';
import { CreateTransferScheduleDto } from './dto/create-transfer-schedule.dto.js';
import type { TransferScheduleListResponse, TransferScheduleResponse } from './transfer-schedule-response.js';

/**
 * Transfer schedule routes, mounted under `bank/…` and `orgs/:orgId/bank/…`. Thin: parses the ids
 * (malformed → uniform 404) and the page (invalid → 400), loads the lazy `BankModule` and
 * delegates to its services. Reads are open to every member and `user-scoped`; writes are `never`
 * cached. Bodies only through `@StrictBody()`, never logged.
 */
@OwnerScopedController('bank')
export class TransferSchedulesController {
  private readonly loader: BankModuleLoader;

  /**
   * @param {BankModuleLoader} loader - Loads the lazy `BankModule`.
   */
  constructor(loader: BankModuleLoader) {
    this.loader = loader;
  }

  /**
   * `GET <base>/transfer-schedules.json?page=N`.
   * @param {OwnerContext} owner - The resolved owner.
   * @param {unknown} rawPage - The raw `page` query value.
   * @returns {Promise<TransferScheduleListResponse>} `{ transfer_schedules, pagination }`.
   */
  @Get('transfer-schedules.json')
  async list(@CurrentOwner() owner: OwnerContext, @Query('page') rawPage: unknown): Promise<TransferScheduleListResponse> {
    const page = parsePage(rawPage);
    const { transferSchedules } = await this.loader.services();

    return transferSchedules.list(owner, page);
  }

  /**
   * `POST <base>/transfer-schedules.json`. 201 with the schedule.
   * @param {OwnerContext} owner - The resolved owner.
   * @param {CreateTransferScheduleDto} dto - The schedule fields.
   * @returns {Promise<{ transfer_schedule: TransferScheduleResponse }>} The created schedule.
   */
  @Post('transfer-schedules.json')
  @MinOrgRole(OrgRole.USER)
  @CachePolicy(CacheClass.Never)
  async create(
    @CurrentOwner() owner: OwnerContext,
      @StrictBody() dto: CreateTransferScheduleDto,
  ): Promise<{ transfer_schedule: TransferScheduleResponse }> {
    const { transferSchedules } = await this.loader.services();

    return { transfer_schedule: await transferSchedules.create(owner, dto) };
  }

  /**
   * `GET <base>/transfer-schedules/:scheduleId.json`.
   * @param {OwnerContext} owner - The resolved owner.
   * @param {string} rawScheduleId - The raw `:scheduleId`.
   * @returns {Promise<{ transfer_schedule: TransferScheduleResponse }>} The schedule.
   */
  @Get('transfer-schedules/:scheduleId.json')
  async find(
    @CurrentOwner() owner: OwnerContext,
      @Param('scheduleId') rawScheduleId: string,
  ): Promise<{ transfer_schedule: TransferScheduleResponse }> {
    const scheduleId = parseId(rawScheduleId);
    const { transferSchedules } = await this.loader.services();

    return { transfer_schedule: await transferSchedules.find(owner, scheduleId) };
  }
}
