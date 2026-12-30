import type { Transporter } from 'nodemailer';
import type SMTPTransport from 'nodemailer/lib/smtp-transport/index.js';

/**
 * The concrete nodemailer transporter `nodemailer.createTransport` returns
 * for SMTP options. Spelled out so the generic never defaults to `any`.
 */
export type MailTransporter = Transporter<SMTPTransport.SentMessageInfo, SMTPTransport.Options>;

/**
 * Message fields an {@link EmailMethod} delivers. Mirrors the subset of
 * `SendMailParams` (see `mail.service.ts`) that has already been resolved
 * to a concrete `from` address by the time delivery is attempted.
 */
export interface EmailMethodMessage {
  from: string;
  to: string;
  subject: string;
  text: string;
  html?: string;
}

/**
 * Outcome of a successful {@link EmailMethod.deliver} call.
 */
export interface EmailMethodResult {
  messageId?: string;
}

/**
 * Seam abstracting how a message is actually handed off (native SMTP today,
 * future providers later). `MailService.sendEmail` resolves one `EmailMethod`
 * by name from the registry `MailModule` provides and delegates delivery to
 * it once email is known to be enabled.
 */
export interface EmailMethod {
  /**
   * Delivers one message.
   * @param {EmailMethodMessage} _message - The resolved from/to/subject/bodies.
   * @returns {Promise<EmailMethodResult>} Resolves with the provider's
   *   message id, when available.
   * @throws {Error} When the recipient is rejected or the underlying
   *   transport throws.
   */
  deliver(_message: EmailMethodMessage): Promise<EmailMethodResult>;
}

/**
 * The built-in {@link EmailMethod}: delivery through the injected nodemailer
 * `Transporter`. Preserves the exact accepted/rejected handling that used to
 * live inline in `MailService`. Always registered, but holds a `null`
 * transporter when email is disabled or the configured method is not
 * `native`; `deliver` then throws instead of dereferencing it.
 */
export class NativeEmailMethod implements EmailMethod {
  private readonly transporter: MailTransporter | null;

  /**
   * @param {MailTransporter | null} transporter - The boot-time nodemailer
   *   transporter, or `null` when email is disabled or the configured method
   *   is not `native` (the method is then registered but not configured).
   */
  constructor(transporter: MailTransporter | null) {
    this.transporter = transporter;
  }

  /**
   * @param {EmailMethodMessage} message - The resolved from/to/subject/bodies.
   * @returns {Promise<EmailMethodResult>} `{ messageId }` from the transport.
   * @throws {Error} `mail: native method is not configured` when the
   *   transporter is `null`; when `info.rejected` is non-empty and
   *   `info.accepted` is empty (`mail: recipient rejected: <addrs>`); or when
   *   the transport throws.
   */
  async deliver(message: EmailMethodMessage): Promise<EmailMethodResult> {
    if (this.transporter === null) {
      throw new Error('mail: native method is not configured');
    }

    const info = await this.transporter.sendMail({
      from: message.from,
      to: message.to,
      subject: message.subject,
      text: message.text,
      html: message.html,
    });

    if (info.rejected?.length && !info.accepted?.length) {
      throw new Error(`mail: recipient rejected: ${info.rejected.join(', ')}`);
    }

    return { messageId: info.messageId };
  }
}
