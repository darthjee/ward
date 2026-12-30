import { ConfigModule, ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import type { PidgeyClient } from 'pidgey-client';
import { LoggingModule } from '../../src/core/logging/logging.module.js';
import { MailModule } from '../../src/mail/mail.module.js';
import { MailService } from '../../src/mail/mail.service.js';
import { PidgeyEmailMethod } from '../../src/pidgey/pidgey-email.method.js';
import type { PidgeyConfig } from '../../src/pidgey/pidgey.config.js';
import { buildPidgeyClientOptions, createPidgeyClient, PidgeyModule } from '../../src/pidgey/pidgey.module.js';
import { PIDGEY_CLIENT, PIDGEY_EMAIL_METHOD } from '../../src/pidgey/pidgey.tokens.js';

const TOKEN = 'secret-token-do-not-log';

const config: PidgeyConfig = {
  baseUrl: 'https://pidgey.example.com',
  token: TOKEN,
  timeoutMs: 5000,
  maxRetries: 2,
  integration: 'my-integration',
};

function fakeLogger() {
  return { error: jest.fn(), info: jest.fn(), debug: jest.fn(), warn: jest.fn() };
}

function buildModule(client: Pick<PidgeyClient, 'send'> | null, mailService: { registerMethod: jest.Mock }, logger = fakeLogger()) {
  const method = new PidgeyEmailMethod(client);

  return { module: new PidgeyModule(mailService as never, method, logger as never), method, logger };
}

describe('buildPidgeyClientOptions', () => {
  it('returns exactly token, baseUrl, timeoutMs and maxRetries', () => {
    const options = buildPidgeyClientOptions(config);

    expect(options).toEqual({
      token: TOKEN,
      baseUrl: 'https://pidgey.example.com',
      timeoutMs: 5000,
      maxRetries: 2,
    });
    expect(Object.keys(options).sort()).toEqual(['baseUrl', 'maxRetries', 'timeoutMs', 'token']);
    expect(options).not.toHaveProperty('integration');
    expect(options).not.toHaveProperty('allowInsecureHttp');
    expect(options).not.toHaveProperty('retryAmbiguous');
  });
});

describe('createPidgeyClient', () => {
  it('returns null for a null config', () => {
    expect(createPidgeyClient(null)).toBeNull();
  });

  it('returns a client with a send function for a valid config', () => {
    const client = createPidgeyClient(config);

    expect(typeof client?.send).toBe('function');
  });
});

describe('PidgeyModule#onModuleInit', () => {
  it('registers the method under "pidgey"', () => {
    const mailService = { registerMethod: jest.fn() };
    const { module, method } = buildModule({ send: jest.fn() }, mailService);

    module.onModuleInit();

    expect(mailService.registerMethod).toHaveBeenCalledTimes(1);
    expect(mailService.registerMethod).toHaveBeenCalledWith('pidgey', method);
  });

  it('lets a MailService built from the same registry dispatch to the method', async () => {
    const send = jest.fn().mockResolvedValue({});
    const registry: Record<string, never> = {};
    const mailService = new MailService(
      { enabled: true, from: '', transport: null, method: 'pidgey' },
      registry,
      {} as never,
      fakeLogger() as never,
    );
    const { module } = buildModule({ send }, mailService as never);

    module.onModuleInit();
    const result = await mailService.sendEmail({ to: 'a@example.com', subject: 's', body: 'b' });

    expect(result).toEqual({ status: 'sent', method: 'pidgey', messageId: undefined });
    expect(send).toHaveBeenCalledWith({ to: 'a@example.com', subject: 's', text: 'b' });
  });

  it('still registers when email is disabled, and deliver then throws "not configured"', async () => {
    const mailService = { registerMethod: jest.fn() };
    const { module, method } = buildModule(createPidgeyClient(null), mailService);

    module.onModuleInit();

    expect(mailService.registerMethod).toHaveBeenCalledWith('pidgey', method);
    await expect(
      method.deliver({ from: 'x', to: 'a@example.com', subject: 's', text: 'b' }),
    ).rejects.toThrow('mail: pidgey method is not configured');
  });

  it('logs exactly one error and does not throw on a duplicate registration', () => {
    const mailService = {
      registerMethod: jest.fn(() => {
        throw new Error('mail: method already registered: pidgey');
      }),
    };
    const { module, logger } = buildModule({ send: jest.fn() }, mailService);

    expect(() => module.onModuleInit()).not.toThrow();

    expect(logger.error).toHaveBeenCalledTimes(1);
    expect(logger.error).toHaveBeenCalledWith('pidgey method registration failed', {
      context: 'PidgeyModule',
      reason: 'mail: method already registered: pidgey',
    });
    const logged = JSON.stringify(logger.error.mock.calls);

    expect(logged).not.toContain(TOKEN);
  });
});

describe('PidgeyModule DI boot', () => {
  const pidgeyVars = {
    WARD_PIDGEY_BASE_URL: 'https://pidgey.example.com',
    WARD_PIDGEY_TOKEN: TOKEN,
  };
  const smtpVars = {
    WARD_EMAIL_HOST: 'smtp.example.com',
    WARD_EMAIL_FROM: 'no-reply@ward.local',
  };

  async function boot(values: Record<string, string | undefined>, client?: { send: jest.Mock }) {
    const all = { WARD_LOG_LEVEL: 'error', ...values };
    const configService = { get: jest.fn((key: string, fallback?: unknown) => all[key as keyof typeof all] ?? fallback) };
    const builder = Test.createTestingModule({
      imports: [ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }), LoggingModule, MailModule, PidgeyModule],
    })
      .overrideProvider(ConfigService)
      .useValue(configService);
    const moduleRef = await (client ? builder.overrideProvider(PIDGEY_CLIENT).useValue(client) : builder).compile();

    await moduleRef.init();
    return moduleRef;
  }

  function registeredMethods(mailService: MailService): Map<string, unknown> {
    return (mailService as unknown as { methods: Map<string, unknown> }).methods;
  }

  it.each([
    ['disabled/native', {}],
    ['disabled/pidgey', { WARD_EMAIL_METHOD: 'pidgey' }],
    ['enabled/native', { WARD_EMAILS_ENABLED: 'true', ...smtpVars }],
  ])('boots in the %s state with pidgey registered and no client', async (_label, values) => {
    const moduleRef = await boot(values);

    expect(registeredMethods(moduleRef.get(MailService)).has('pidgey')).toBe(true);
    expect(moduleRef.get(PIDGEY_CLIENT, { strict: false })).toBeNull();
    await moduleRef.close();
  });

  it('boots enabled/pidgey with exactly one client and pidgey registered', async () => {
    const moduleRef = await boot({
      WARD_EMAILS_ENABLED: 'true',
      WARD_EMAIL_METHOD: 'pidgey',
      ...pidgeyVars,
    });
    const client = moduleRef.get<{ send: unknown }>(PIDGEY_CLIENT, { strict: false });

    expect(typeof client.send).toBe('function');
    expect(registeredMethods(moduleRef.get(MailService)).has('pidgey')).toBe(true);
    await moduleRef.close();
  });

  describe('integration slug', () => {
    const enabled = {
      WARD_EMAILS_ENABLED: 'true',
      WARD_EMAIL_METHOD: 'pidgey',
      ...pidgeyVars,
    };
    const email = { from: 'x', to: 'a@example.com', subject: 's', text: 'b' };

    it('builds the method with the configured slug', async () => {
      const client = { send: jest.fn().mockResolvedValue({}) };
      const moduleRef = await boot({ ...enabled, WARD_PIDGEY_INTEGRATION: ' my-integration ' }, client);

      await moduleRef.get<PidgeyEmailMethod>(PIDGEY_EMAIL_METHOD, { strict: false }).deliver(email);

      expect(client.send).toHaveBeenCalledWith({
        to: 'a@example.com',
        subject: 's',
        text: 'b',
        integration: 'my-integration',
      });
      await moduleRef.close();
    });

    it.each([['unset', undefined], ['blank', '  ']])('sends no integration when it is %s', async (_label, value) => {
      const client = { send: jest.fn().mockResolvedValue({}) };
      const moduleRef = await boot({ ...enabled, WARD_PIDGEY_INTEGRATION: value }, client);

      await moduleRef.get<PidgeyEmailMethod>(PIDGEY_EMAIL_METHOD, { strict: false }).deliver(email);

      expect(client.send.mock.calls[0][0]).not.toHaveProperty('integration');
      await moduleRef.close();
    });
  });

  it('rejects compile when PIDGEY_BASE_URL is missing', async () => {
    await expect(
      boot({
        WARD_EMAILS_ENABLED: 'true',
        WARD_EMAIL_METHOD: 'pidgey',
        WARD_PIDGEY_TOKEN: TOKEN,
      }),
    ).rejects.toThrow(
      'mail: WARD_EMAILS_ENABLED is true but the following are missing/invalid: '
        + 'WARD_PIDGEY_BASE_URL',
    );
  });

  it('rejects compile on an unknown method', async () => {
    await expect(boot({ WARD_EMAIL_METHOD: 'carrier-pigeon' })).rejects.toThrow(
      'WARD_EMAIL_METHOD',
    );
  });
});
