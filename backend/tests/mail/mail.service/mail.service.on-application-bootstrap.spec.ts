import { setupMailService } from '../../support/mail/mail-service-setup.js';
import { disabledConfig, enabledConfig } from '../../support/mail/mail.fixtures.js';

const states = [
  ['enabled', enabledConfig],
  ['disabled', disabledConfig],
] as const;

describe('MailService#onApplicationBootstrap', () => {
  it.each(states)('passes when the configured method is registered (%s)', (_label, config) => {
    const service = setupMailService().makeService(config);

    expect(() => service.onApplicationBootstrap()).not.toThrow();
  });

  it.each(states)('throws when the configured method is not registered (%s)', (_label, config) => {
    const service = setupMailService().makeService({ ...config, method: 'pidgey' });

    expect(() => service.onApplicationBootstrap())
      .toThrow('mail: configured method is not registered: pidgey');
  });
});
