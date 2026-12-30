import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer from 'nodemailer';
import { buildMailConfig, type MailConfig } from './mail.config.js';
import { NativeEmailMethod, type EmailMethod, type MailTransporter } from './mail.method.js';
import { MailService } from './mail.service.js';
import { MAIL_CONFIG, MAIL_METHODS, MAIL_TEMPLATES, MAIL_TRANSPORT } from './mail.tokens.js';
import { buildTemplateRegistry, type TemplateRegistry } from './template-registry.js';
import { LoggerService } from '../core/logging/logger.service.js';

export { MAIL_CONFIG, MAIL_METHODS, MAIL_TEMPLATES, MAIL_TRANSPORT } from './mail.tokens.js';

const TEMPLATES_DIR = join(dirname(fileURLToPath(import.meta.url)), 'templates');

/**
 * Builds the boot-time transporter from the resolved config. Returns
 * `null` when outbound email is disabled, and also when it is enabled but the
 * configured method is not `native` (the config then carries no transport
 * options); otherwise builds the transporter. Uses the injected Core logger to
 * emit one line about the resulting state. "Enabled" is decided by
 * `config.enabled` alone. The line carries the method, plus the SMTP host
 * only when a transport is built — never the whole config, which holds the
 * SMTP password.
 * @param {MailConfig} config - The frozen config from `buildMailConfig`.
 * @param {LoggerService} logger - The injected Core logger.
 * @returns {MailTransporter | null} The transporter, or `null` when disabled
 *   or when the configured method is not `native`.
 */
export function createMailTransport(config: MailConfig, logger: LoggerService): MailTransporter | null {
  if (!config.enabled) {
    logger.info('outbound email disabled', { context: 'MailModule' });
    return null;
  }

  if (config.transport === null) {
    logger.info('outbound email enabled', { context: 'MailModule', method: config.method });
    return null;
  }

  logger.info('outbound email enabled', {
    context: 'MailModule',
    method: config.method,
    host: config.transport.host,
  });
  return nodemailer.createTransport(config.transport);
}

/**
 * Builds the `EmailMethod` registry keyed by method name. Constructed once
 * at boot regardless of whether mail is enabled — `native` is always
 * registered, holding `null` when email is disabled or the configured method
 * is not `native`. In the disabled case it is never invoked, since
 * `MailService.sendEmail` short-circuits before resolving a method; otherwise
 * its `deliver` throws `mail: native method is not configured`.
 * @param {MailTransporter | null} transport - The boot-time transporter, or
 *   `null` when email is disabled or the configured method is not `native`.
 * @returns {Record<string, EmailMethod>} The initial registry, holding only
 *   the `native` method (others are added via `MailService#registerMethod`).
 */
function createMailMethods(transport: MailTransporter | null): Record<string, EmailMethod> {
  return {
    native: new NativeEmailMethod(transport),
  };
}

/**
 * Always-on outbound-email module (imported directly into `AppModule`, not
 * lazy-loaded). Resolves `WARD_EMAIL_*` once into a frozen `MailConfig`,
 * builds the nodemailer transporter from it, and exports `MailService` for
 * other modules' direct-DI use, along with the resolved `MAIL_CONFIG` (so
 * modules registering extra methods can read it). This is the only file that
 * imports `nodemailer`.
 */
@Module({
  providers: [
    {
      provide: MAIL_CONFIG,
      inject: [ConfigService],
      useFactory: (configService: ConfigService): MailConfig => buildMailConfig(configService),
    },
    {
      provide: MAIL_TRANSPORT,
      inject: [MAIL_CONFIG, LoggerService],
      useFactory: (config: MailConfig, logger: LoggerService): MailTransporter | null =>
        createMailTransport(config, logger),
    },
    {
      provide: MAIL_METHODS,
      inject: [MAIL_TRANSPORT],
      useFactory: (transport: MailTransporter | null): Record<string, EmailMethod> =>
        createMailMethods(transport),
    },
    {
      provide: MAIL_TEMPLATES,
      useFactory: (): TemplateRegistry => buildTemplateRegistry(TEMPLATES_DIR),
    },
    MailService,
  ],
  exports: [MailService, MAIL_CONFIG],
})
// NestJS module classes are intentionally empty; all behavior lives in @Module().
// eslint-disable-next-line @typescript-eslint/no-extraneous-class
export class MailModule {}
