import { Delete, Get, HttpCode, HttpStatus, Param, Patch, Post, Query } from '@nestjs/common';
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
import { UpdateTransferScheduleDto } from './dto/update-transfer-schedule.dto.js';
import type { TransferOccurrenceListResponse, TransferOccurrenceResponse } from './transfer-occurrence-response.js';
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

  /**
   * `PATCH <base>/transfer-schedules/:scheduleId.json`.
   * @param {OwnerContext} owner - The resolved owner.
   * @param {string} rawScheduleId - The raw `:scheduleId`.
   * @param {UpdateTransferScheduleDto} dto - The fields to change.
   * @returns {Promise<{ transfer_schedule: TransferScheduleResponse }>} The edited schedule.
   */
  @Patch('transfer-schedules/:scheduleId.json')
  @MinOrgRole(OrgRole.USER)
  @CachePolicy(CacheClass.Never)
  async update(
    @CurrentOwner() owner: OwnerContext,
      @Param('scheduleId') rawScheduleId: string,
      @StrictBody() dto: UpdateTransferScheduleDto,
  ): Promise<{ transfer_schedule: TransferScheduleResponse }> {
    const scheduleId = parseId(rawScheduleId);
    const { transferScheduleLifecycle } = await this.loader.services();

    return { transfer_schedule: await transferScheduleLifecycle.update(owner, scheduleId, dto) };
  }

  /**
   * `DELETE <base>/transfer-schedules/:scheduleId.json`. 204 on success.
   * @param {OwnerContext} owner - The resolved owner.
   * @param {string} rawScheduleId - The raw `:scheduleId`.
   * @returns {Promise<void>}
   */
  @Delete('transfer-schedules/:scheduleId.json')
  @MinOrgRole(OrgRole.ADMIN)
  @CachePolicy(CacheClass.Never)
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@CurrentOwner() owner: OwnerContext, @Param('scheduleId') rawScheduleId: string): Promise<void> {
    const scheduleId = parseId(rawScheduleId);
    const { transferScheduleLifecycle } = await this.loader.services();

    await transferScheduleLifecycle.delete(owner, scheduleId);
  }

  /**
   * `POST <base>/transfer-schedules/:scheduleId/pause.json`.
   * @param {OwnerContext} owner - The resolved owner.
   * @param {string} rawScheduleId - The raw `:scheduleId`.
   * @returns {Promise<{ transfer_schedule: TransferScheduleResponse }>} The paused schedule.
   */
  @Post('transfer-schedules/:scheduleId/pause.json')
  @MinOrgRole(OrgRole.USER)
  @CachePolicy(CacheClass.Never)
  @HttpCode(HttpStatus.OK)
  async pause(
    @CurrentOwner() owner: OwnerContext,
      @Param('scheduleId') rawScheduleId: string,
  ): Promise<{ transfer_schedule: TransferScheduleResponse }> {
    const scheduleId = parseId(rawScheduleId);
    const { transferScheduleLifecycle } = await this.loader.services();

    return { transfer_schedule: await transferScheduleLifecycle.pause(owner, scheduleId) };
  }

  /**
   * `POST <base>/transfer-schedules/:scheduleId/resume.json`.
   * @param {OwnerContext} owner - The resolved owner.
   * @param {string} rawScheduleId - The raw `:scheduleId`.
   * @returns {Promise<{ transfer_schedule: TransferScheduleResponse }>} The active schedule.
   */
  @Post('transfer-schedules/:scheduleId/resume.json')
  @MinOrgRole(OrgRole.USER)
  @CachePolicy(CacheClass.Never)
  @HttpCode(HttpStatus.OK)
  async resume(
    @CurrentOwner() owner: OwnerContext,
      @Param('scheduleId') rawScheduleId: string,
  ): Promise<{ transfer_schedule: TransferScheduleResponse }> {
    const scheduleId = parseId(rawScheduleId);
    const { transferScheduleLifecycle } = await this.loader.services();

    return { transfer_schedule: await transferScheduleLifecycle.resume(owner, scheduleId) };
  }

  /**
   * `POST <base>/transfer-schedules/:scheduleId/stop.json`.
   * @param {OwnerContext} owner - The resolved owner.
   * @param {string} rawScheduleId - The raw `:scheduleId`.
   * @returns {Promise<{ transfer_schedule: TransferScheduleResponse }>} The stopped schedule.
   */
  @Post('transfer-schedules/:scheduleId/stop.json')
  @MinOrgRole(OrgRole.USER)
  @CachePolicy(CacheClass.Never)
  @HttpCode(HttpStatus.OK)
  async stop(
    @CurrentOwner() owner: OwnerContext,
      @Param('scheduleId') rawScheduleId: string,
  ): Promise<{ transfer_schedule: TransferScheduleResponse }> {
    const scheduleId = parseId(rawScheduleId);
    const { transferScheduleLifecycle } = await this.loader.services();

    return { transfer_schedule: await transferScheduleLifecycle.stop(owner, scheduleId) };
  }

  /**
   * `GET <base>/transfer-schedules/:scheduleId/occurrences.json?page=N`.
   * @param {OwnerContext} owner - The resolved owner.
   * @param {string} rawScheduleId - The raw `:scheduleId`.
   * @param {unknown} rawPage - The raw `page` query value.
   * @returns {Promise<TransferOccurrenceListResponse>} `{ occurrences, pagination }`.
   */
  @Get('transfer-schedules/:scheduleId/occurrences.json')
  async occurrences(
    @CurrentOwner() owner: OwnerContext,
      @Param('scheduleId') rawScheduleId: string,
      @Query('page') rawPage: unknown,
  ): Promise<TransferOccurrenceListResponse> {
    const scheduleId = parseId(rawScheduleId);
    const { transferOccurrences } = await this.loader.services();

    return transferOccurrences.list(owner, scheduleId, rawPage);
  }

  /**
   * `POST <base>/transfer-schedules/:scheduleId/occurrences/:nominalDate/skip.json`.
   * @param {OwnerContext} owner - The resolved owner.
   * @param {string} rawScheduleId - The raw `:scheduleId`.
   * @param {string} nominalDate - The nominal date (`YYYY-MM-DD`).
   * @returns {Promise<{ occurrence: TransferOccurrenceResponse }>} The skipped occurrence.
   */
  @Post('transfer-schedules/:scheduleId/occurrences/:nominalDate/skip.json')
  @MinOrgRole(OrgRole.USER)
  @CachePolicy(CacheClass.Never)
  @HttpCode(HttpStatus.OK)
  async skip(
    @CurrentOwner() owner: OwnerContext,
      @Param('scheduleId') rawScheduleId: string,
      @Param('nominalDate') nominalDate: string,
  ): Promise<{ occurrence: TransferOccurrenceResponse }> {
    const scheduleId = parseId(rawScheduleId);
    const { transferOccurrences } = await this.loader.services();

    return { occurrence: await transferOccurrences.skip(owner, scheduleId, nominalDate) };
  }

  /**
   * `DELETE <base>/transfer-schedules/:scheduleId/occurrences/:nominalDate/skip.json`. 204 on success.
   * @param {OwnerContext} owner - The resolved owner.
   * @param {string} rawScheduleId - The raw `:scheduleId`.
   * @param {string} nominalDate - The nominal date (`YYYY-MM-DD`).
   * @returns {Promise<void>}
   */
  @Delete('transfer-schedules/:scheduleId/occurrences/:nominalDate/skip.json')
  @MinOrgRole(OrgRole.ADMIN)
  @CachePolicy(CacheClass.Never)
  @HttpCode(HttpStatus.NO_CONTENT)
  async unskip(
    @CurrentOwner() owner: OwnerContext,
      @Param('scheduleId') rawScheduleId: string,
      @Param('nominalDate') nominalDate: string,
  ): Promise<void> {
    const scheduleId = parseId(rawScheduleId);
    const { transferOccurrences } = await this.loader.services();

    await transferOccurrences.unskip(owner, scheduleId, nominalDate);
  }
}
