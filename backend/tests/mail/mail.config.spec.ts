import { buildMailConfig } from '../../src/mail/mail.config.js';

function fakeConfigService(values: Record<string, string | undefined>) {
  return { get: jest.fn((key: string) => values[key]) } as never;
}

describe('buildMailConfig', () => {
  describe('when email is disabled', () => {
    it.each([
      ['unset', undefined],
      ['"false"', 'false'],
      ['"anything"', 'anything'],
    ])('returns a frozen disabled config when WARD_EMAILS_ENABLED is %s', (_label, value) => {
      const config = buildMailConfig(fakeConfigService({ WARD_EMAILS_ENABLED: value }));

      expect(config).toEqual({ enabled: false, from: '', transport: null, method: 'native' });
      expect(Object.isFrozen(config)).toBe(true);
    });

    it('defaults method to native when WARD_EMAIL_METHOD is unset', () => {
      const config = buildMailConfig(fakeConfigService({}));

      expect(config.method).toBe('native');
    });

    it('resolves an explicit known method', () => {
      const config = buildMailConfig(fakeConfigService({ WARD_EMAIL_METHOD: 'native' }));

      expect(config.method).toBe('native');
    });

    it('resolves pidgey as a known method', () => {
      const config = buildMailConfig(fakeConfigService({ WARD_EMAIL_METHOD: 'pidgey' }));

      expect(config.method).toBe('pidgey');
    });

    it('throws naming WARD_EMAIL_METHOD when it is set to an unknown value', () => {
      const config = fakeConfigService({ WARD_EMAIL_METHOD: 'carrier-pigeon' });

      expect(() => buildMailConfig(config)).toThrow('WARD_EMAIL_METHOD');
    });
  });

  describe('when email is enabled', () => {
    const base = {
      WARD_EMAILS_ENABLED: 'true',
      WARD_EMAIL_HOST: 'smtp.example.com',
      WARD_EMAIL_FROM: 'no-reply@ward.local',
    };

    it('resolves an enabled config echoing from and building a transport', () => {
      const config = buildMailConfig(fakeConfigService(base));

      expect(config.enabled).toBe(true);
      expect(config.from).toBe('no-reply@ward.local');
      expect(config.transport).not.toBeNull();
      expect(Object.isFrozen(config)).toBe(true);
    });

    it('defaults method to native when WARD_EMAIL_METHOD is unset', () => {
      const config = buildMailConfig(fakeConfigService(base));

      expect(config.method).toBe('native');
    });

    it('resolves an explicit known method', () => {
      const config = buildMailConfig(fakeConfigService({ ...base, WARD_EMAIL_METHOD: 'native' }));

      expect(config.method).toBe('native');
    });

    it('throws naming WARD_EMAIL_METHOD when it is set to an unknown value', () => {
      const config = fakeConfigService({ ...base, WARD_EMAIL_METHOD: 'carrier-pigeon' });

      expect(() => buildMailConfig(config)).toThrow('WARD_EMAIL_METHOD');
    });

    it('accepts pidgey without any SMTP variable', () => {
      const config = buildMailConfig(
        fakeConfigService({
          WARD_EMAILS_ENABLED: 'true',
          WARD_EMAIL_METHOD: 'pidgey',
        }),
      );

      expect(config).toEqual({ enabled: true, from: '', transport: null, method: 'pidgey' });
    });

    it('names the method alongside the missing SMTP variables when the method is unknown', () => {
      const config = fakeConfigService({
        WARD_EMAILS_ENABLED: 'true',
        WARD_EMAIL_METHOD: 'carrier-pigeon',
      });

      expect(() => buildMailConfig(config)).toThrow(
        'WARD_EMAIL_HOST, WARD_EMAIL_FROM, WARD_EMAIL_METHOD',
      );
    });

    it('throws naming WARD_EMAIL_HOST when the host is missing', () => {
      const config = fakeConfigService({ ...base, WARD_EMAIL_HOST: undefined });

      expect(() => buildMailConfig(config)).toThrow('WARD_EMAIL_HOST');
    });

    it('throws naming WARD_EMAIL_FROM when the from address is missing', () => {
      const config = fakeConfigService({ ...base, WARD_EMAIL_FROM: undefined });

      expect(() => buildMailConfig(config)).toThrow('WARD_EMAIL_FROM');
    });

    it('throws naming WARD_EMAIL_PORT when the port is set but not a positive number', () => {
      const config = fakeConfigService({ ...base, WARD_EMAIL_PORT: 'not-a-port' });

      expect(() => buildMailConfig(config)).toThrow('WARD_EMAIL_PORT');
    });

    it('throws naming WARD_EMAIL_TIMEOUT_MS when the timeout is set but not a positive number', () => {
      const config = fakeConfigService({ ...base, WARD_EMAIL_TIMEOUT_MS: '-5' });

      expect(() => buildMailConfig(config)).toThrow('WARD_EMAIL_TIMEOUT_MS');
    });

    it('lists every offending var in a single thrown message', () => {
      const config = fakeConfigService({
        WARD_EMAILS_ENABLED: 'true',
        WARD_EMAIL_PORT: 'nope',
      });

      expect(() => buildMailConfig(config)).toThrow(
        'mail: WARD_EMAILS_ENABLED is true but the following are missing/invalid: '
          + 'WARD_EMAIL_HOST, WARD_EMAIL_FROM, WARD_EMAIL_PORT',
      );
    });

    it('defaults the port to 587 when unset', () => {
      const config = buildMailConfig(fakeConfigService(base));

      expect(config.transport?.port).toBe(587);
    });

    it('marks the transport secure with no STARTTLS upgrade on port 465', () => {
      const config = buildMailConfig(fakeConfigService({ ...base, WARD_EMAIL_PORT: '465' }));

      expect(config.transport?.secure).toBe(true);
      expect(config.transport?.requireTLS).toBeFalsy();
    });

    it('requires a STARTTLS upgrade on port 587 when USE_TLS is unset', () => {
      const config = buildMailConfig(fakeConfigService({ ...base, WARD_EMAIL_PORT: '587' }));

      expect(config.transport?.secure).toBe(false);
      expect(config.transport?.requireTLS).toBe(true);
    });

    it('does not require STARTTLS when USE_TLS is "false"', () => {
      const config = buildMailConfig(fakeConfigService({ ...base, WARD_EMAIL_USE_TLS: 'false' }));

      expect(config.transport?.requireTLS).toBe(false);
    });

    it('forces STARTTLS when credentials are set even if USE_TLS is "false" on a non-465 port', () => {
      const config = buildMailConfig(fakeConfigService({
        ...base,
        WARD_EMAIL_PORT: '587',
        WARD_EMAIL_USE_TLS: 'false',
        WARD_EMAIL_USER: 'mailer',
        WARD_EMAIL_PASSWORD: 'test-placeholder',
      }));

      expect(config.transport?.requireTLS).toBe(true);
    });

    it('includes auth only when both user and password are set', () => {
      const config = buildMailConfig(fakeConfigService({
        ...base,
        WARD_EMAIL_USER: 'mailer',
        WARD_EMAIL_PASSWORD: 'test-placeholder',
      }));

      expect(config.transport?.auth).toEqual({ user: 'mailer', pass: 'test-placeholder' });
    });

    it('omits auth when only the user is set', () => {
      const config = buildMailConfig(fakeConfigService({ ...base, WARD_EMAIL_USER: 'mailer' }));

      expect(config.transport?.auth).toBeUndefined();
    });

    it('defaults the three timeout fields to 10000 when TIMEOUT_MS is unset', () => {
      const config = buildMailConfig(fakeConfigService(base));

      expect(config.transport?.connectionTimeout).toBe(10000);
      expect(config.transport?.greetingTimeout).toBe(10000);
      expect(config.transport?.socketTimeout).toBe(10000);
    });

    it('echoes TIMEOUT_MS into the three timeout fields when set', () => {
      const config = buildMailConfig(fakeConfigService({ ...base, WARD_EMAIL_TIMEOUT_MS: '2500' }));

      expect(config.transport?.connectionTimeout).toBe(2500);
      expect(config.transport?.greetingTimeout).toBe(2500);
      expect(config.transport?.socketTimeout).toBe(2500);
    });

    it('trims surrounding whitespace on host, from and user', () => {
      const config = buildMailConfig(fakeConfigService({
        WARD_EMAILS_ENABLED: 'true',
        WARD_EMAIL_HOST: '  smtp.example.com  ',
        WARD_EMAIL_FROM: '  no-reply@ward.local  ',
        WARD_EMAIL_USER: '  mailer  ',
        WARD_EMAIL_PASSWORD: 'test-placeholder',
      }));

      expect(config.transport?.host).toBe('smtp.example.com');
      expect(config.from).toBe('no-reply@ward.local');
      expect(config.transport?.auth).toEqual({ user: 'mailer', pass: 'test-placeholder' });
    });
  });
});
