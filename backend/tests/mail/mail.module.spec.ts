import type { MailConfig } from '../../src/mail/mail.config.js';
import { createMailTransport, MailModule } from '../../src/mail/mail.module.js';
import { MailService } from '../../src/mail/mail.service.js';
import { MAIL_CONFIG } from '../../src/mail/mail.tokens.js';

const PASSWORD = 'test-placeholder-password';

function fakeLogger() {
  return { info: jest.fn() };
}

function nativeConfig(): MailConfig {
  return {
    enabled: true,
    from: 'no-reply@ward.local',
    method: 'native',
    transport: {
      host: 'smtp.example.com',
      port: 587,
      secure: false,
      requireTLS: true,
      auth: { user: 'mailer', pass: PASSWORD },
      connectionTimeout: 1000,
      greetingTimeout: 1000,
      socketTimeout: 1000,
    },
  };
}

describe('createMailTransport', () => {
  describe('when email is disabled', () => {
    const config: MailConfig = { enabled: false, from: '', transport: null, method: 'native' };

    it('logs "outbound email disabled" and returns null', () => {
      const logger = fakeLogger();

      const result = createMailTransport(config, logger as never);

      expect(result).toBeNull();
      expect(logger.info).toHaveBeenCalledTimes(1);
      expect(logger.info).toHaveBeenCalledWith('outbound email disabled', { context: 'MailModule' });
    });
  });

  describe('when email is enabled with the native method', () => {
    it('logs "outbound email enabled" with method and host and returns a transporter', () => {
      const logger = fakeLogger();

      const result = createMailTransport(nativeConfig(), logger as never);

      expect(result).not.toBeNull();
      expect(typeof result?.sendMail).toBe('function');
      expect(logger.info).toHaveBeenCalledTimes(1);
      expect(logger.info).toHaveBeenCalledWith('outbound email enabled', {
        context: 'MailModule',
        method: 'native',
        host: 'smtp.example.com',
      });
    });

    it('never logs the config object or the SMTP password', () => {
      const config = nativeConfig();
      const logger = fakeLogger();

      createMailTransport(config, logger as never);

      const logged = JSON.stringify(logger.info.mock.calls);

      expect(logged).not.toContain(PASSWORD);
      for (const call of logger.info.mock.calls) {
        expect(call).not.toContain(config);
        expect(call).not.toContain(config.transport);
      }
    });
  });

  describe('when email is enabled with another method', () => {
    const config = { enabled: true, from: '', transport: null, method: 'fake-method' } as MailConfig;

    it('logs "outbound email enabled" with the method and no host, and returns null', () => {
      const logger = fakeLogger();

      const result = createMailTransport(config, logger as never);

      expect(result).toBeNull();
      expect(logger.info).toHaveBeenCalledTimes(1);
      expect(logger.info).toHaveBeenCalledWith('outbound email enabled', {
        context: 'MailModule',
        method: 'fake-method',
      });
      expect(logger.info.mock.calls[0][1]).not.toHaveProperty('host');
    });
  });
});

describe('MailModule exports', () => {
  it('exports MailService and MAIL_CONFIG', () => {
    const exported = Reflect.getMetadata('exports', MailModule) as unknown[];

    expect(exported).toEqual([MailService, MAIL_CONFIG]);
  });
});
