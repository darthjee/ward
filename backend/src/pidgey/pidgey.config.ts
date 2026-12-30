import { ConfigService } from '@nestjs/config';
import { MailConfig, readTrimmed, throwIfInvalid } from '../mail/mail.config.js';

// The `WARD_EMAIL_METHOD` value that selects the Pidgey method.
const PIDGEY_METHOD = 'pidgey';
// Default request timeout (ms), used when `WARD_PIDGEY_TIMEOUT_MS` is unset/blank.
const DEFAULT_PIDGEY_TIMEOUT_MS = 10000;
// Default retry count, used when `WARD_PIDGEY_MAX_RETRIES` is unset/blank.
const DEFAULT_PIDGEY_MAX_RETRIES = 1;
// Highest accepted value for `WARD_PIDGEY_MAX_RETRIES`.
const MAX_PIDGEY_RETRIES = 5;
// Strict non-negative integer: digits only (rejects `1e4`, `0x10`, `10.0`, `-1`, `+5`).
const STRICT_INTEGER = /^\d+$/;
// Highest accepted `WARD_PIDGEY_TIMEOUT_MS` (larger values overflow Node timers).
const MAX_PIDGEY_TIMEOUT_MS = 2147483647;
// Raw base URL must start with `https://` (case-insensitive scheme).
const HTTPS_PREFIX = /^https:\/\//i;
// Characters the WHATWG URL parser would drop or normalise away: `?`, `#`, `@`, whitespace, controls.
const FORBIDDEN_BASE_URL_CHARS = /[?#@\s\p{Cc}]/u;

/**
 * Frozen, plain-data configuration of the Pidgey email method, resolved
 * from the `WARD_PIDGEY_*` env vars.
 */
export interface PidgeyConfig {
  baseUrl: string;
  token: string;
  timeoutMs: number;
  maxRetries: number;
  /** Optional Pidgey integration slug sent with every email; `null` lets Pidgey choose. */
  integration: string | null;
}

/**
 * Builds the frozen {@link PidgeyConfig} from `WARD_PIDGEY_*`.
 * Pure apart from the `ConfigService` reads. Reads no `PIDGEY_*` variable
 * when email is disabled or the configured method is not `pidgey`.
 * @param {ConfigService} configService - Supplies the `WARD_PIDGEY_*` values.
 * @param {MailConfig} mailConfig - The resolved mail config, deciding whether Pidgey is in use.
 * @returns {PidgeyConfig | null} The frozen config, or `null` when email is disabled or
 *   the method is not `pidgey`.
 * @throws {Error} Naming (never the values of) every missing/invalid variable.
 */
export function buildPidgeyConfig(
  configService: ConfigService,
  mailConfig: MailConfig,
): PidgeyConfig | null {
  if (!mailConfig.enabled || mailConfig.method !== PIDGEY_METHOD) {
    return null;
  }

  const baseUrl = readTrimmed(configService, 'WARD_PIDGEY_BASE_URL');
  const token = readTrimmed(configService, 'WARD_PIDGEY_TOKEN');
  const timeoutRaw = readTrimmed(configService, 'WARD_PIDGEY_TIMEOUT_MS');
  const retriesRaw = readTrimmed(configService, 'WARD_PIDGEY_MAX_RETRIES');

  const integration = blankToNull(readTrimmed(configService, 'WARD_PIDGEY_INTEGRATION'));

  const timeoutMs = parseStrictInteger(timeoutRaw, DEFAULT_PIDGEY_TIMEOUT_MS);
  const maxRetries = parseStrictInteger(retriesRaw, DEFAULT_PIDGEY_MAX_RETRIES);

  const invalid: string[] = [];

  if (!isValidBaseUrl(baseUrl)) {
    invalid.push('WARD_PIDGEY_BASE_URL');
  }
  if (token === '') {
    invalid.push('WARD_PIDGEY_TOKEN');
  }
  if (Number.isNaN(timeoutMs) || timeoutMs <= 0 || timeoutMs > MAX_PIDGEY_TIMEOUT_MS) {
    invalid.push('WARD_PIDGEY_TIMEOUT_MS');
  }
  if (Number.isNaN(maxRetries) || maxRetries > MAX_PIDGEY_RETRIES) {
    invalid.push('WARD_PIDGEY_MAX_RETRIES');
  }

  throwIfInvalid(true, invalid);

  return Object.freeze({
    baseUrl,
    token,
    timeoutMs,
    maxRetries,
    integration,
  });
}

/**
 * Maps a blank (already-trimmed) value to `null`.
 * @param {string} value - The already-trimmed raw value (`''` when unset).
 * @returns {string | null} `null` when blank, `value` otherwise.
 */
function blankToNull(value: string): string | null {
  return value === '' ? null : value;
}

/**
 * Checks the Pidgey base URL: absolute, `https:` only (loopback included),
 * non-empty host, no credentials, no query string and no fragment. A path
 * prefix is allowed. The raw value is validated (not just the parsed URL):
 * it must start with `https://` and contain no `?`, `#`, `@`, whitespace or
 * control characters, since the stored value is the raw one.
 * @param {string} value - The already-trimmed raw value (`''` when unset).
 * @returns {boolean} `true` when the URL is acceptable.
 */
function isValidBaseUrl(value: string): boolean {
  if (value === '' || !HTTPS_PREFIX.test(value) || FORBIDDEN_BASE_URL_CHARS.test(value)) {
    return false;
  }

  try {
    const url = new URL(value);

    return (
      url.protocol === 'https:' &&
      url.hostname !== '' &&
      url.username === '' &&
      url.password === '' &&
      url.search === '' &&
      url.hash === ''
    );
  } catch {
    return false;
  }
}

/**
 * Parses an optional strict non-negative integer env var (digits only).
 * @param {string} raw - The already-trimmed raw value (`''` when unset).
 * @param {number} fallback - Returned when `raw` is `''`.
 * @returns {number} `fallback` when blank, the parsed integer when `raw`
 *   is digits only and a safe integer, `NaN` otherwise.
 */
function parseStrictInteger(raw: string, fallback: number): number {
  if (raw === '') {
    return fallback;
  }

  if (!STRICT_INTEGER.test(raw)) {
    return NaN;
  }

  const parsed = Number(raw);

  return Number.isSafeInteger(parsed) ? parsed : NaN;
}
