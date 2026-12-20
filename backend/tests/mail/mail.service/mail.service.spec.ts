import type { MailService, SendEmailResult } from '../../../src/mail/mail.service.js';
import { setupMailService } from '../../support/mail/mail-service-setup.js';
import { disabledConfig, enabledConfig, templateParams, validParams } from '../../support/mail/mail.fixtures.js';

type EntryPoint = {
  name: string;
  call: (service: MailService, overrides?: Record<string, unknown>) => Promise<SendEmailResult>;
  sentSubject: string;
  skipLogAttr: Record<string, string>;
};

const entryPoints: EntryPoint[] = [
  {
    name: 'sendEmail',
    call: (service, overrides = {}) => service.sendEmail({ ...validParams, ...overrides }),
    sentSubject: 'Subject line',
    skipLogAttr: { subject: 'Subject line' },
  },
  {
    name: 'sendEmailTemplate',
    call: (service, overrides = {}) => service.sendEmailTemplate({ ...templateParams, ...overrides }),
    sentSubject: 'Hi Sam',
    skipLogAttr: { template: 'welcome' },
  },
];

describe('MailService', () => {
  let deliver: jest.Mock;
  let logger: ReturnType<typeof setupMailService>['logger'];
  let makeService: ReturnType<typeof setupMailService>['makeService'];

  beforeEach(() => {
    ({ deliver, logger, makeService } = setupMailService());
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe.each(entryPoints)('$name', ({ call, sentSubject, skipLogAttr }) => {
    describe('when enabled and the delivery succeeds', () => {
      beforeEach(() => {
        deliver.mockResolvedValue({ messageId: 'abc' });
      });

      it('uses the per-call method when params provide one', async () => {
        const otherDeliver = jest.fn().mockResolvedValue({ messageId: 'xyz' });
        const service = makeService(enabledConfig, {
          native: { deliver },
          other: { deliver: otherDeliver },
        });

        const result = await call(service, { method: 'other' });

        expect(deliver).not.toHaveBeenCalled();
        expect(otherDeliver).toHaveBeenCalledTimes(1);
        expect(result).toEqual({ status: 'sent', method: 'other', messageId: 'xyz' });
      });

      it('uses an explicit from address when params provide one', async () => {
        const service = makeService(enabledConfig);

        await call(service, { from: 'alerts@ward.local' });

        expect(deliver).toHaveBeenCalledWith(expect.objectContaining({ from: 'alerts@ward.local' }));
      });

      it('logs a debug line confirming the enabled flag check passed before sending', async () => {
        const service = makeService(enabledConfig);

        await call(service);

        expect(logger.debug).toHaveBeenCalledWith(
          'email enabled; sending',
          expect.objectContaining({
            context: 'MailService',
            to: 'user@example.com',
            subject: sentSubject,
            method: 'native',
          }),
        );
        expect(logger.info).not.toHaveBeenCalled();
        expect(logger.warn).not.toHaveBeenCalled();
      });
    });

    describe('when email is disabled', () => {
      it('skips the send, logs a debug line carrying the method and never touches a method', async () => {
        const service = makeService(disabledConfig);

        const result = await call(service);

        expect(result).toEqual({ status: 'skipped', method: 'native' });
        expect(deliver).not.toHaveBeenCalled();
        expect(logger.debug).toHaveBeenCalledWith(
          'email disabled; skipping send',
          expect.objectContaining({
            context: 'MailService',
            to: 'user@example.com',
            ...skipLogAttr,
            method: 'native',
          }),
        );
      });

      it('still throws for an unknown method even though nothing else would happen', async () => {
        const service = makeService(disabledConfig);

        await expect(call(service, { method: 'carrier-pigeon' })).rejects.toThrow(
          'mail: unknown method: carrier-pigeon',
        );
        expect(deliver).not.toHaveBeenCalled();
      });
    });

    describe('when the method is unknown', () => {
      it('rejects before any delivery attempt', async () => {
        const service = makeService(enabledConfig);

        await expect(call(service, { method: 'carrier-pigeon' })).rejects.toThrow(
          'mail: unknown method: carrier-pigeon',
        );
        expect(deliver).not.toHaveBeenCalled();
      });
    });

    describe('when delivery fails', () => {
      it('does not leak the bodies into the failure log', async () => {
        deliver.mockRejectedValue(new Error('boom'));
        const service = makeService(enabledConfig);

        await expect(call(service)).rejects.toThrow('boom');

        const [, attrs] = logger.error.mock.calls[0] as [string, Record<string, unknown>];
        expect(JSON.stringify(attrs)).not.toContain('PLAIN_BODY_SECRET');
        expect(JSON.stringify(attrs)).not.toContain('HTML_BODY_SECRET');
      });

      it('stringifies a non-Error rejection for the failure log', async () => {
        deliver.mockRejectedValue('plain string failure');
        const service = makeService(enabledConfig);

        await expect(call(service)).rejects.toBe('plain string failure');

        const [, attrs] = logger.error.mock.calls[0] as [string, Record<string, unknown>];
        expect(attrs.reason).toBe('plain string failure');
      });
    });
  });
});
