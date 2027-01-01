import { ConfigService } from '@nestjs/config';

/** Injection token for the frozen {@link TransferSweepConfig} resolved at boot. */
export const TRANSFER_SWEEP_CONFIG = 'TRANSFER_SWEEP_CONFIG';

// Shortest sweep secret accepted.
const MIN_SECRET_LENGTH = 32;

/** Frozen scheduled-transfer sweep configuration, resolved once at boot. */
export interface TransferSweepConfig {
  /** The sweep's shared secret, or `null` when the sweep is off. */
  secret: string | null;
}

/**
 * Builds the frozen {@link TransferSweepConfig} from `WARD_TRANSFER_SWEEP_SECRET`. Called once by
 * `BankConfigModule`'s `useFactory`.
 * @param {ConfigService} configService - Supplies the variable, and the reminder sweep's secret
 *   it must differ from.
 * @returns {TransferSweepConfig} The frozen config; a blank secret means off.
 * @throws {Error} When the secret is set but shorter than 32 characters, or equal to
 *   `WARD_REMINDER_SWEEP_SECRET`. The message never holds a secret.
 */
export function buildTransferSweepConfig(configService: ConfigService): TransferSweepConfig {
  const secret = (configService.get<string>('WARD_TRANSFER_SWEEP_SECRET') ?? '').trim();

  if (secret === '') {
    return Object.freeze({ secret: null });
  }

  if (secret.length < MIN_SECRET_LENGTH) {
    throw new Error(`bank: WARD_TRANSFER_SWEEP_SECRET must have at least ${MIN_SECRET_LENGTH} characters`);
  }

  if (secret === (configService.get<string>('WARD_REMINDER_SWEEP_SECRET') ?? '').trim()) {
    throw new Error('bank: WARD_TRANSFER_SWEEP_SECRET must differ from WARD_REMINDER_SWEEP_SECRET');
  }

  return Object.freeze({ secret });
}
