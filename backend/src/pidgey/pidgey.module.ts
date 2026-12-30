import { Inject, Module, type OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PidgeyClient } from 'pidgey-client';
import { PidgeyEmailMethod } from './pidgey-email.method.js';
import { buildPidgeyConfig, type PidgeyConfig } from './pidgey.config.js';
import { PIDGEY_CLIENT, PIDGEY_CONFIG, PIDGEY_EMAIL_METHOD } from './pidgey.tokens.js';
import { LoggerService } from '../core/logging/logger.service.js';
import type { MailConfig } from '../mail/mail.config.js';
import { MailModule } from '../mail/mail.module.js';
import { MailService } from '../mail/mail.service.js';
import { MAIL_CONFIG } from '../mail/mail.tokens.js';

export { PIDGEY_CLIENT, PIDGEY_CONFIG, PIDGEY_EMAIL_METHOD } from './pidgey.tokens.js';

/**
 * The options object `PidgeyClient`'s constructor accepts (the package does
 * not export a named type for it).
 */
export type PidgeyClientOptions = NonNullable<ConstructorParameters<typeof PidgeyClient>[0]>;

/**
 * Maps the resolved config to the client options. Pure. Never sets
 * `allowInsecureHttp` or `retryAmbiguous`, so the client keeps its safe
 * defaults.
 * @param {PidgeyConfig} config - The frozen Pidgey config.
 * @returns {PidgeyClientOptions} Exactly `{ token, baseUrl, timeoutMs, maxRetries }`.
 */
export function buildPidgeyClientOptions(config: PidgeyConfig): PidgeyClientOptions {
  return {
    token: config.token,
    baseUrl: config.baseUrl,
    timeoutMs: config.timeoutMs,
    maxRetries: config.maxRetries,
  };
}

/**
 * Builds the Pidgey client. This is the only place `PidgeyClient` is
 * constructed.
 * @param {PidgeyConfig | null} config - The frozen config, or `null` when
 *   Pidgey is not in use.
 * @returns {Pick<PidgeyClient, 'send'> | null} The client, or `null` when
 *   `config` is `null`.
 */
export function createPidgeyClient(config: PidgeyConfig | null): Pick<PidgeyClient, 'send'> | null {
  if (config === null) {
    return null;
  }

  return new PidgeyClient(buildPidgeyClientOptions(config));
}

/**
 * Always-on module that resolves the Pidgey config, builds the client and
 * registers the `pidgey` email method into `MailService` on init. It exports
 * nothing: the method is reached only through `MailService`. The token, the
 * client and the config are never logged.
 */
@Module({
  imports: [MailModule],
  providers: [
    {
      provide: PIDGEY_CONFIG,
      inject: [ConfigService, MAIL_CONFIG],
      useFactory: (configService: ConfigService, mailConfig: MailConfig): PidgeyConfig | null =>
        buildPidgeyConfig(configService, mailConfig),
    },
    {
      provide: PIDGEY_CLIENT,
      inject: [PIDGEY_CONFIG],
      useFactory: createPidgeyClient,
    },
    {
      provide: PIDGEY_EMAIL_METHOD,
      inject: [PIDGEY_CLIENT, PIDGEY_CONFIG],
      useFactory: (
        client: Pick<PidgeyClient, 'send'> | null,
        config: PidgeyConfig | null,
      ): PidgeyEmailMethod => new PidgeyEmailMethod(client, config?.integration ?? null),
    },
  ],
})
export class PidgeyModule implements OnModuleInit {
  /**
   * @param {MailService} mailService - The mail service the method is registered into.
   * @param {PidgeyEmailMethod} method - The Pidgey email method.
   * @param {LoggerService} logger - The injected Core logger.
   */
  constructor(
    private readonly mailService: MailService,
    @Inject(PIDGEY_EMAIL_METHOD) private readonly method: PidgeyEmailMethod,
    private readonly logger: LoggerService,
  ) {}

  /**
   * Registers the `pidgey` method into `MailService`, in every boot state
   * (including email disabled). A registration failure is logged (only the
   * error message) and not rethrown.
   * @returns {void}
   */
  onModuleInit(): void {
    try {
      this.mailService.registerMethod('pidgey', this.method);
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);

      this.logger.error('pidgey method registration failed', { context: 'PidgeyModule', reason });
    }
  }
}
