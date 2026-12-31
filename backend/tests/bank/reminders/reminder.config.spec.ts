import type { ConfigService } from '@nestjs/config';
import { buildReminderConfig } from '../../../src/bank/reminders/reminder.config.js';

const build = (values: Record<string, string>) =>
  buildReminderConfig({ get: (key: string) => values[key] } as unknown as ConfigService);

const SECRET = 's'.repeat(32);

describe('buildReminderConfig', () => {
  it.each<Record<string, string>>([{}, { WARD_REMINDER_SWEEP_SECRET: '   ' }])('is off without a secret (%j)', (values) => {
    expect(build(values)).toEqual({ secret: null, frontendBaseUrl: '' });
  });

  it('freezes the secret and the base URL without trailing slashes', () => {
    const config = build({ WARD_REMINDER_SWEEP_SECRET: SECRET, FRONTEND_BASE_URL: 'https://app.example/' });

    expect(config).toEqual({ secret: SECRET, frontendBaseUrl: 'https://app.example' });
    expect(Object.isFrozen(config)).toBe(true);
  });

  it('fails for a short secret, without echoing it', () => {
    const short = 'x'.repeat(31);

    expect(() => build({ WARD_REMINDER_SWEEP_SECRET: short, FRONTEND_BASE_URL: 'https://app.example' }))
      .toThrow(/at least 32 characters/);
    expect(() => build({ WARD_REMINDER_SWEEP_SECRET: short })).not.toThrow(new RegExp(short));
  });

  it.each([undefined, ' '])('fails with a secret and the base URL %j', (baseUrl) => {
    const values = { WARD_REMINDER_SWEEP_SECRET: SECRET, ...(baseUrl === undefined ? {} : { FRONTEND_BASE_URL: baseUrl }) };

    expect(() => build(values)).toThrow(/FRONTEND_BASE_URL is required/);
  });
});
