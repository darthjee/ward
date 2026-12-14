import { templates } from './mail.fixtures.js';
import type { MailConfig } from '../../../src/mail/mail.config.js';
import { MailService } from '../../../src/mail/mail.service.js';

// Setup shared by the MailService unit specs (mail.service, mail.service.send-email,
// mail.service.send-email-template).

/**
 * Builds fresh `MailService` doubles: a `native` delivery method backed by a `deliver` mock, a
 * recording logger, and a `makeService` factory wiring them with the shared templates. Every
 * double is created on each call, so specs never share state.
 * @returns {object} The `deliver` mock, the methods map, the logger and the service factory.
 */
export function setupMailService() {
  const deliver = jest.fn();
  const methods = { native: { deliver } };
  const logger = { debug: jest.fn(), info: jest.fn(), warn: jest.fn(), error: jest.fn() };
  const makeService = (config: MailConfig, methodsArg: unknown = methods): MailService =>
    new MailService(config, methodsArg as never, templates as never, logger as never);

  return { deliver, methods, logger, makeService };
}
