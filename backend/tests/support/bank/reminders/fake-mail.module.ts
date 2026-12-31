import { join } from 'node:path';
import { Module } from '@nestjs/common';
import { LoggerService } from '../../../../src/core/logging/logger.service.js';
import { MailService } from '../../../../src/mail/mail.service.js';
import { MAIL_CONFIG } from '../../../../src/mail/mail.tokens.js';
import { buildTemplateRegistry } from '../../../../src/mail/template-registry.js';

// Stands in for `MailModule` in the sweep e2e spec (through `jest.mock`): the real
// `MailService` and templates over a recording delivery method.

/** The delivery method's mock. */
export const mockDeliver = jest.fn();

const templates = buildTemplateRegistry(join(__dirname, '..', '..', '..', '..', 'src', 'mail', 'templates'));
const config = { enabled: true, from: 'no-reply@ward.local', transport: null, method: 'native' };

@Module({
  providers: [
    { provide: MAIL_CONFIG, useValue: config },
    {
      provide: MailService,
      inject: [LoggerService],
      useFactory: (logger: LoggerService): MailService =>
        new MailService(config, { native: { deliver: mockDeliver } }, templates, logger),
    },
  ],
  exports: [MailService, MAIL_CONFIG],
})
// NestJS module classes are intentionally empty; all behavior lives in @Module().
// eslint-disable-next-line @typescript-eslint/no-extraneous-class
export class MailModule {}
