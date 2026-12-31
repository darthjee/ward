import { setupMailService } from '../../support/mail/mail-service-setup.js';
import { disabledConfig, enabledConfig, templateParams } from '../../support/mail/mail.fixtures.js';

describe('MailService redactRecipient', () => {
  let setup: ReturnType<typeof setupMailService>;

  beforeEach(() => {
    setup = setupMailService();
  });

  const logged = (): string =>
    JSON.stringify([setup.logger.debug.mock.calls, setup.logger.error.mock.calls]);
  const rejection = new Error('rejected recipients: user@example.com');

  it('keeps the address out of the sending and error lines, still rejecting', async () => {
    setup.deliver.mockRejectedValue(rejection);
    const service = setup.makeService(enabledConfig);

    await expect(service.sendEmailTemplate({ ...templateParams, redactRecipient: true })).rejects.toBe(rejection);

    expect(setup.logger.debug).toHaveBeenCalledTimes(1);
    expect(setup.logger.error).toHaveBeenCalledTimes(1);
    expect(logged()).not.toContain('user@example.com');
    expect(setup.logger.error.mock.calls[0][1]).not.toHaveProperty('reason');
  });

  it('keeps the address out of the disabled line', async () => {
    const service = setup.makeService(disabledConfig);

    await expect(service.sendEmailTemplate({ ...templateParams, redactRecipient: true }))
      .resolves.toEqual({ status: 'skipped', method: 'native' });

    expect(setup.logger.debug).toHaveBeenCalledTimes(1);
    expect(logged()).not.toContain('user@example.com');
  });

  it('still delivers to the address', async () => {
    setup.deliver.mockResolvedValue({ messageId: 'abc' });
    const service = setup.makeService(enabledConfig);

    await service.sendEmailTemplate({ ...templateParams, redactRecipient: true });

    expect(setup.deliver).toHaveBeenCalledWith(expect.objectContaining({ to: 'user@example.com' }));
  });

  it('logs the recipient and reason without the flag', async () => {
    setup.deliver.mockRejectedValue(rejection);
    const service = setup.makeService(enabledConfig);

    await expect(service.sendEmailTemplate(templateParams)).rejects.toBe(rejection);

    expect(setup.logger.debug.mock.calls[0][1]).toMatchObject({ to: 'user@example.com' });
    expect(setup.logger.error.mock.calls[0][1]).toMatchObject({ to: 'user@example.com', reason: rejection.message });
  });

  it('logs the recipient on the disabled line without the flag', async () => {
    await setup.makeService(disabledConfig).sendEmailTemplate(templateParams);

    expect(setup.logger.debug.mock.calls[0][1]).toMatchObject({ to: 'user@example.com', template: 'welcome' });
  });
});
