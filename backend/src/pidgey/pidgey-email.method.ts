import { PidgeyError, type PidgeyClient } from 'pidgey-client';
import type { EmailMethod, EmailMethodMessage, EmailMethodResult } from '../mail/mail.method.js';

/** Thrown when the method is registered but no client was built. */
const NOT_CONFIGURED = 'mail: pidgey method is not configured';

/** Reported for anything that is not a PidgeyError, or whose code is not code-shaped. */
const UNKNOWN_CODE = 'UNKNOWN';

/** Shape of a code that may be echoed: upper-case identifier, at most 64 chars. Not a list of known codes. */
const CODE_SHAPE = /^[A-Z][A-Z0-9_]{0,63}$/;

/** The fields `client.send` understands; `from` is deliberately absent. */
interface PidgeySendPayload {
  to: string;
  subject: string;
  text: string;
  html?: string;
  integration?: string;
}

/**
 * {@link EmailMethod} backed by `pidgey-client`. Every failure is re-thrown as
 * a fresh `Error` carrying only the code, the HTTP status and `possiblySent`.
 * Always constructible: it holds a `null` client when no client was built, and
 * `deliver` then throws instead of dereferencing it.
 */
export class PidgeyEmailMethod implements EmailMethod {
  private readonly client: Pick<PidgeyClient, 'send'> | null;
  private readonly integration: string | null;

  /**
   * @param {Pick<PidgeyClient, 'send'> | null} client - The Pidgey client, or
   *   `null` when none was built (the method is then registered but not
   *   configured).
   * @param {string | null} [integration] - The Pidgey integration slug sent as
   *   the `integration` field; `null` (the default) omits the field.
   */
  constructor(client: Pick<PidgeyClient, 'send'> | null, integration: string | null = null) {
    this.client = client;
    this.integration = integration;
  }

  /**
   * @param {EmailMethodMessage} message - The resolved from/to/subject/bodies.
   *   `from` is not forwarded: the sender is decided by Pidgey. The configured
   *   `integration` slug, when set, is sent along.
   * @returns {Promise<EmailMethodResult>} `{}`; Pidgey promises no message id,
   *   and a replayed send counts as sent.
   * @throws {Error} `mail: pidgey method is not configured` when the client is
   *   `null`; `mail: pidgey send failed: ...` (redacted, without `cause`) when
   *   the client throws.
   */
  async deliver(message: EmailMethodMessage): Promise<EmailMethodResult> {
    if (this.client === null) {
      throw new Error(NOT_CONFIGURED);
    }

    const payload: PidgeySendPayload = {
      to: message.to,
      subject: message.subject,
      text: message.text,
      ...(message.html === undefined ? {} : { html: message.html }),
      ...(this.integration === null ? {} : { integration: this.integration }),
    };

    try {
      await this.client.send(payload);
    } catch (error) {
      throw new Error(toFailureMessage(error));
    }

    return {};
  }
}

/**
 * Builds the redacted failure message. Reads only `code`, `statusCode` and
 * `possiblySent` from the error.
 * @param {unknown} error - Whatever `client.send` threw.
 * @returns {string} The message safe to be logged.
 */
function toFailureMessage(error: unknown): string {
  if (!(error instanceof PidgeyError)) {
    return `mail: pidgey send failed: ${UNKNOWN_CODE} (possiblySent true)`;
  }

  const possiblySent = Boolean(error.possiblySent);
  const status = typeof error.statusCode === 'number' ? `status ${error.statusCode}, ` : '';

  return `mail: pidgey send failed: ${safeCode(error.code)} (${status}possiblySent ${possiblySent})`;
}

/**
 * Echoes a code only when it is code-shaped.
 * @param {unknown} code - The code carried by the error.
 * @returns {string} The code itself, or `UNKNOWN` when absent or malformed.
 */
function safeCode(code: unknown): string {
  return typeof code === 'string' && CODE_SHAPE.test(code) ? code : UNKNOWN_CODE;
}
