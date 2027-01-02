import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import type { UpdateReminderPreferenceDto } from './dto/update-reminder-preference.dto.js';
import { ErrorCodes } from '../../core/http/error-codes.js';
import { ReminderPreference, type ReminderLeadDays } from '../entities/reminder-preference.entity.js';
import { isMysqlError, MYSQL_DUPLICATE_ENTRY } from '../mysql-errors.js';

/** The public view of a preference: never the user, the sweep cursor or delivery state. */
export interface ReminderPreferenceResponse {
  enabled: boolean;
  in_app_enabled: boolean;
  lead_days: ReminderLeadDays;
}

const DEFAULTS: Readonly<ReminderPreferenceResponse> = { enabled: false, in_app_enabled: false, lead_days: 3 };

type Changes = Partial<Pick<ReminderPreference, 'enabled' | 'inAppEnabled' | 'leadDays'>>;

/**
 * A personal user's bill-reminder preference (lazy `BankModule`). A missing row reads as the
 * defaults and reading never creates one.
 */
@Injectable()
export class ReminderPreferenceService {
  private readonly repository: Repository<ReminderPreference>;

  /**
   * @param {Repository<ReminderPreference>} repository - The preference repository.
   */
  constructor(@InjectRepository(ReminderPreference) repository: Repository<ReminderPreference>) {
    this.repository = repository;
  }

  /**
   * @param {number} userId - The personal owner.
   * @returns {Promise<ReminderPreferenceResponse>} The stored preference, or the defaults.
   */
  async get(userId: number): Promise<ReminderPreferenceResponse> {
    const row = await this.repository.findOneBy({ userId });

    return row
      ? { enabled: row.enabled, in_app_enabled: row.inAppEnabled, lead_days: row.leadDays }
      : { ...DEFAULTS };
  }

  /**
   * Changes the given fields, creating the row when needed, and resets the sweep cursor so the
   * next sweep reads the new preference.
   * @param {number} userId - The personal owner.
   * @param {UpdateReminderPreferenceDto} dto - The fields to change.
   * @returns {Promise<ReminderPreferenceResponse>} The preference after the change.
   * @throws {BadRequestException} 400 when the body carries none of the fields.
   */
  async update(userId: number, dto: UpdateReminderPreferenceDto): Promise<ReminderPreferenceResponse> {
    const changes = this.#changesOf(dto);

    if (!await this.repository.findOneBy({ userId }) && await this.#create(userId, changes)) {
      return this.get(userId);
    }

    await this.repository.update({ userId }, { ...changes, lastSweptAt: null });

    return this.get(userId);
  }

  #changesOf({ enabled, in_app_enabled: inAppEnabled, lead_days: leadDays }: UpdateReminderPreferenceDto): Changes {
    const changes: Changes = {
      ...(enabled === undefined ? {} : { enabled }),
      ...(inAppEnabled === undefined ? {} : { inAppEnabled }),
      ...(leadDays === undefined ? {} : { leadDays }),
    };

    if (Object.keys(changes).length === 0) {
      throw new BadRequestException({ code: ErrorCodes.VALIDATION_FAILED, message: 'enabled, in_app_enabled or lead_days is required' });
    }

    return changes;
  }

  // `false` when a concurrent request created the row first.
  async #create(userId: number, changes: Changes): Promise<boolean> {
    const row = this.repository.create({
      userId,
      enabled: DEFAULTS.enabled,
      inAppEnabled: DEFAULTS.in_app_enabled,
      leadDays: DEFAULTS.lead_days,
      lastSweptAt: null,
      ...changes,
    });

    try {
      await this.repository.save(row);
    } catch (error) {
      if (isMysqlError(error, MYSQL_DUPLICATE_ENTRY)) {
        return false;
      }
      throw error;
    }

    return true;
  }
}
