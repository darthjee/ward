import { setupMailService } from '../../support/mail/mail-service-setup.js';
import { enabledConfig, validParams } from '../../support/mail/mail.fixtures.js';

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

  describe('sendEmail', () => {
    describe('when enabled and the delivery succeeds', () => {
      beforeEach(() => {
        deliver.mockResolvedValue({ messageId: 'abc' });
      });

      it('calls the resolved method once with the message fields and returns a sent result', async () => {
        const service = makeService(enabledConfig);

        const result = await service.sendEmail({ ...validParams });

        expect(deliver).toHaveBeenCalledTimes(1);
        expect(deliver).toHaveBeenCalledWith({
          from: 'no-reply@ward.local',
          to: 'user@example.com',
          subject: 'Subject line',
          text: 'PLAIN_BODY_SECRET',
          html: '<p>HTML_BODY_SECRET</p>',
        });
        expect(result).toEqual({ status: 'sent', method: 'native', messageId: 'abc' });
      });

      it('falls back to the configured from address when params omit it', async () => {
        const service = makeService(enabledConfig);

        await service.sendEmail({ ...validParams });

        expect(deliver).toHaveBeenCalledWith(expect.objectContaining({ from: 'no-reply@ward.local' }));
      });
    });

    describe('when delivery rejects', () => {
      it('rejects with the same error and logs the method without leaking the bodies', async () => {
        const error = new Error('transport exploded');
        deliver.mockRejectedValue(error);
        const service = makeService(enabledConfig);

        await expect(service.sendEmail({ ...validParams })).rejects.toBe(error);

        expect(logger.error).toHaveBeenCalledTimes(1);
        const [, attrs] = logger.error.mock.calls[0] as [string, Record<string, unknown>];
        expect(attrs.reason).toBe('transport exploded');
        expect(attrs.method).toBe('native');
        expect(JSON.stringify(attrs)).not.toContain('PLAIN_BODY_SECRET');
        expect(JSON.stringify(attrs)).not.toContain('HTML_BODY_SECRET');
        expect(attrs.reason).not.toContain('Error:');
      });
    });

    describe('when the recipient is rejected', () => {
      it('propagates the rejection naming the rejected recipient', async () => {
        deliver.mockRejectedValue(new Error('mail: recipient rejected: user@example.com'));
        const service = makeService(enabledConfig);

        await expect(service.sendEmail({ ...validParams })).rejects.toThrow('user@example.com');
      });
    });

    describe('when the to field is blank', () => {
      it.each([['empty', ''], ['whitespace', '   ']])('rejects without calling deliver (%s)', async (_label, to) => {
        const service = makeService(enabledConfig);

        await expect(service.sendEmail({ ...validParams, to })).rejects.toThrow("mail: 'to' is required");
        expect(deliver).not.toHaveBeenCalled();
      });
    });

    describe('when a header field contains a newline', () => {
      it('rejects via the header-injection guard without calling deliver', async () => {
        const service = makeService(enabledConfig);

        await expect(
          service.sendEmail({ ...validParams, subject: 'Hi\nBcc: evil@example.com' }),
        ).rejects.toThrow('mail: header field contains a newline');
        expect(deliver).not.toHaveBeenCalled();
      });
    });
  });
});
