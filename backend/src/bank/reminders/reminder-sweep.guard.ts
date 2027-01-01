import { CanActivate, ExecutionContext, Inject, Injectable } from '@nestjs/common';
import { REMINDER_CONFIG, type ReminderConfig } from './reminder.config.js';
import { checkSweepSecret } from '../sweep-secret.js';

/**
 * Protects the reminder sweep with a shared secret, compared in constant time. A missing or
 * wrong header, or an unset secret, answers the uniform 404 before the handler, so nothing
 * lazy is loaded.
 */
@Injectable()
export class ReminderSweepGuard implements CanActivate {
  private readonly config: ReminderConfig;

  /**
   * @param {ReminderConfig} config - Holds the expected secret.
   */
  constructor(@Inject(REMINDER_CONFIG) config: ReminderConfig) {
    this.config = config;
  }

  /**
   * @param {ExecutionContext} context - The current request's execution context.
   * @returns {boolean} `true` for the right secret.
   * @throws {NotFoundException} Otherwise.
   */
  canActivate(context: ExecutionContext): boolean {
    return checkSweepSecret(context, this.config.secret);
  }
}
