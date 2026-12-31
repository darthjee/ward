import { ConfigService } from '@nestjs/config';

/** Injection token for the frozen {@link ReminderConfig} resolved at boot. */
export const REMINDER_CONFIG = 'REMINDER_CONFIG';

// Shortest sweep secret accepted.
const MIN_SECRET_LENGTH = 32;

/** Frozen bill-reminder configuration, resolved once at boot. */
export interface ReminderConfig {
  /** The sweep's shared secret, or `null` when reminders are off. */
  secret: string | null;
  /** `FRONTEND_BASE_URL` without trailing slashes, the base of the links in reminder mails. */
  frontendBaseUrl: string;
}

/**
 * Builds the frozen {@link ReminderConfig} from `WARD_REMINDER_SWEEP_SECRET` and
 * `FRONTEND_BASE_URL`. Called once by `BankConfigModule`'s `useFactory`.
 * @param {ConfigService} configService - Supplies both variables.
 * @returns {ReminderConfig} The frozen config; a blank secret means off.
 * @throws {Error} When the secret is set but shorter than 32 characters, or set while
 *   `FRONTEND_BASE_URL` is blank. The message never holds the secret.
 */
export function buildReminderConfig(configService: ConfigService): ReminderConfig {
  const secret = (configService.get<string>('WARD_REMINDER_SWEEP_SECRET') ?? '').trim();
  const frontendBaseUrl = (configService.get<string>('FRONTEND_BASE_URL') ?? '').trim().replace(/\/+$/, '');

  if (secret === '') {
    return Object.freeze({ secret: null, frontendBaseUrl });
  }

  if (secret.length < MIN_SECRET_LENGTH) {
    throw new Error(`bank: WARD_REMINDER_SWEEP_SECRET must have at least ${MIN_SECRET_LENGTH} characters`);
  }

  if (frontendBaseUrl === '') {
    throw new Error('bank: FRONTEND_BASE_URL is required when WARD_REMINDER_SWEEP_SECRET is set');
  }

  return Object.freeze({ secret, frontendBaseUrl });
}
