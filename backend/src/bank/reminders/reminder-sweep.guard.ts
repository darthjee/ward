import { createHash, timingSafeEqual } from 'node:crypto';
import { CanActivate, ExecutionContext, Inject, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { REMINDER_CONFIG, type ReminderConfig } from './reminder.config.js';
import { ownerNotFound } from '../../core/validation/parse-id.js';

/** The request header carrying the sweep's shared secret. */
export const SWEEP_SECRET_HEADER = 'x-ward-sweep-secret';

// Digests have a fixed length, so the comparison leaks nothing about the secret's.
const digest = (value: string): Buffer => createHash('sha256').update(value).digest();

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
    const { secret } = this.config;
    const sent = context.switchToHttp().getRequest<Request>().headers[SWEEP_SECRET_HEADER];

    if (secret === null || typeof sent !== 'string' || !timingSafeEqual(digest(sent), digest(secret))) {
      throw ownerNotFound();
    }

    return true;
  }
}
