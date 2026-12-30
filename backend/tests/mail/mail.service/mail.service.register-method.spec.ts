import { setupMailService } from '../../support/mail/mail-service-setup.js';
import { enabledConfig, validParams } from '../../support/mail/mail.fixtures.js';

describe('MailService#registerMethod', () => {
  it('adds a method that sendEmail can then use', async () => {
    const fakeDeliver = jest.fn().mockResolvedValue({ messageId: 'fake-id' });
    const service = setupMailService().makeService(enabledConfig);

    service.registerMethod('pidgey', { deliver: fakeDeliver });
    const result = await service.sendEmail({ ...validParams, method: 'pidgey' });

    expect(fakeDeliver).toHaveBeenCalledTimes(1);
    expect(result).toEqual({ status: 'sent', method: 'pidgey', messageId: 'fake-id' });
  });

  it('throws when the name is already registered', () => {
    const service = setupMailService().makeService(enabledConfig);

    expect(() => service.registerMethod('native', { deliver: jest.fn() }))
      .toThrow('mail: method already registered: native');
  });

  it('throws on a duplicate registration of an added method', () => {
    const service = setupMailService().makeService(enabledConfig);

    service.registerMethod('pidgey', { deliver: jest.fn() });

    expect(() => service.registerMethod('pidgey', { deliver: jest.fn() }))
      .toThrow('mail: method already registered: pidgey');
  });
});
