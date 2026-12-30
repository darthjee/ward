import type { MailConfig } from '../../src/mail/mail.config.js';
import { buildPidgeyConfig } from '../../src/pidgey/pidgey.config.js';

function fakeConfigService(values: Record<string, string | undefined>) {
  return { get: jest.fn((key: string) => values[key]) };
}

function mailConfig(overrides: Partial<MailConfig> = {}): MailConfig {
  return { enabled: true, from: '', transport: null, method: 'pidgey', ...overrides };
}

const BASE_URL = 'WARD_PIDGEY_BASE_URL';
const TOKEN = 'WARD_PIDGEY_TOKEN';
const TIMEOUT = 'WARD_PIDGEY_TIMEOUT_MS';
const RETRIES = 'WARD_PIDGEY_MAX_RETRIES';
const INTEGRATION = 'WARD_PIDGEY_INTEGRATION';

const valid: Record<string, string> = {
  [BASE_URL]: 'https://pidgey.example.com',
  [TOKEN]: 'secret-token',
};

function build(values: Record<string, string | undefined>) {
  return buildPidgeyConfig(fakeConfigService(values) as never, mailConfig());
}

describe('buildPidgeyConfig', () => {
  describe('when Pidgey is not in use', () => {
    it.each([
      ['email is disabled', mailConfig({ enabled: false })],
      ['the method is native', mailConfig({ method: 'native' })],
    ])('returns null without reading PIDGEY_* when %s', (_label, mail) => {
      const configService = fakeConfigService(valid);

      expect(buildPidgeyConfig(configService as never, mail)).toBeNull();
      const keys = configService.get.mock.calls.map(([key]) => key);

      expect(keys.filter((key) => key.startsWith('WARD_PIDGEY_'))).toEqual([]);
      expect(keys).not.toContain(INTEGRATION);
    });
  });

  describe('when Pidgey is enabled', () => {
    it('requires only PIDGEY_BASE_URL and PIDGEY_TOKEN', () => {
      expect(() => build({})).toThrow(
        'mail: WARD_EMAILS_ENABLED is true but the following are missing/invalid: '
          + `${BASE_URL}, ${TOKEN}`,
      );
    });

    it('returns the frozen config for valid input', () => {
      const config = build({ ...valid, [TIMEOUT]: '5000', [RETRIES]: '3' });

      expect(config).toEqual({
        baseUrl: 'https://pidgey.example.com',
        token: 'secret-token',
        timeoutMs: 5000,
        maxRetries: 3,
        integration: null,
      });
      expect(Object.isFrozen(config)).toBe(true);
    });

    describe('integration', () => {
      it.each([
        ['unset', undefined],
        ['blank', '   '],
      ])('is null when %s', (_label, value) => {
        expect(build({ ...valid, [INTEGRATION]: value })?.integration).toBeNull();
      });

      it('is trimmed when set', () => {
        expect(build({ ...valid, [INTEGRATION]: '  my-integration  ' })?.integration).toBe(
          'my-integration',
        );
      });

      it('is not validated locally', () => {
        expect(build({ ...valid, [INTEGRATION]: 'Not A Slug!' })?.integration).toBe('Not A Slug!');
      });

      it('keeps the config frozen when set', () => {
        expect(Object.isFrozen(build({ ...valid, [INTEGRATION]: 'x' }))).toBe(true);
      });
    });

    it.each([
      ['unset', undefined],
      ['blank', '   '],
    ])('defaults timeoutMs and maxRetries when they are %s', (_label, value) => {
      const config = build({ ...valid, [TIMEOUT]: value, [RETRIES]: value });

      expect(config?.timeoutMs).toBe(10000);
      expect(config?.maxRetries).toBe(1);
    });

    it('trims the base URL and token', () => {
      const config = build({ [BASE_URL]: '  https://pidgey.example.com  ', [TOKEN]: '  tok  ' });

      expect(config?.baseUrl).toBe('https://pidgey.example.com');
      expect(config?.token).toBe('tok');
    });

    it('names both the base URL and the token when both are missing', () => {
      expect(() => build({})).toThrow(
        `mail: WARD_EMAILS_ENABLED is true but the following are missing/invalid: ${BASE_URL}, ${TOKEN}`,
      );
    });

    describe('base URL', () => {
      it.each([
        'http://pidgey.example.com',
        'http://localhost',
        'not a url',
        'https://user:pass@pidgey.example.com',
        'https://user@pidgey.example.com',
        'https://pidgey.example.com?x=1',
        'https://pidgey.example.com#f',
        'https://host/?',
        'https://host/#',
        'https://@host',
        'https://:@host',
        'https:host',
        'https://pidgey.example.com/\tx',
      ])('rejects %s', (value) => {
        expect(() => build({ ...valid, [BASE_URL]: value })).toThrow(BASE_URL);
      });

      it.each([
        'https://pidgey.example.com/mail/',
        'HTTPS://pidgey.example.com',
      ])('accepts %s', (value) => {
        expect(build({ ...valid, [BASE_URL]: value })?.baseUrl).toBe(value);
      });
    });

    describe('token', () => {
      it.each([[''], ['   ']])('rejects a blank token (%j)', (value) => {
        expect(() => build({ ...valid, [TOKEN]: value })).toThrow(TOKEN);
      });
    });

    describe('timeout', () => {
      it.each(['0', '-1', '1.5', '10.0', '1e4', '0x10', 'abc', '9'.repeat(400), '2147483648'])(
        'rejects %s',
        (value) => {
          expect(() => build({ ...valid, [TIMEOUT]: value })).toThrow(TIMEOUT);
        },
      );

      it('accepts the maximum 2147483647', () => {
        expect(build({ ...valid, [TIMEOUT]: '2147483647' })?.timeoutMs).toBe(2147483647);
      });
    });

    describe('retries', () => {
      it.each(['6', '-1', '1.5', '1e0'])('rejects %s', (value) => {
        expect(() => build({ ...valid, [RETRIES]: value })).toThrow(RETRIES);
      });

      it.each([
        ['0', 0],
        ['5', 5],
      ])('accepts %s', (value, expected) => {
        expect(build({ ...valid, [RETRIES]: value })?.maxRetries).toBe(expected);
      });
    });

    it('reports every invalid variable in a single error, in table order', () => {
      expect(() => build({ [BASE_URL]: 'http://x.example.com', [TOKEN]: ' ', [TIMEOUT]: '0', [RETRIES]: '9' })).toThrow(
        `${BASE_URL}, ${TOKEN}, ${TIMEOUT}, ${RETRIES}`,
      );
    });

    it('names variables but never leaks values in the error message', () => {
      const badUrl = 'http://leaky.example.com/secret-path';
      const sentinel = 'sentinel-token-value';
      let message = '';

      try {
        build({ [BASE_URL]: badUrl, [TOKEN]: sentinel, [TIMEOUT]: 'bad-timeout' });
      } catch (error) {
        message = (error as Error).message;
      }

      expect(message).toContain(BASE_URL);
      expect(message).toContain(TIMEOUT);
      expect(message).not.toContain(sentinel);
      expect(message).not.toContain(badUrl);
      expect(message).not.toContain('bad-timeout');
    });

    it('does not leak a valid token when other variables are invalid', () => {
      const token = 'valid-token-xyz';
      let message = '';

      try {
        build({ [BASE_URL]: 'http://x.example.com', [TOKEN]: token, [TIMEOUT]: '0', [RETRIES]: '9' });
      } catch (error) {
        message = (error as Error).message;
      }

      expect(message).toContain(BASE_URL);
      expect(message).not.toContain(token);
    });

    it('does not leak credentials embedded in the base URL', () => {
      let message = '';

      try {
        build({ ...valid, [BASE_URL]: 'https://user:hunter2@host' });
      } catch (error) {
        message = (error as Error).message;
      }

      expect(message).toContain(BASE_URL);
      expect(message).not.toContain('hunter2');
    });
  });
});
