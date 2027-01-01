import type { ConfigService } from '@nestjs/config';
import { buildTransferSweepConfig } from '../../../src/bank/transfer-schedules/transfer-sweep.config.js';

const build = (values: Record<string, string>) =>
  buildTransferSweepConfig({ get: (key: string) => values[key] } as unknown as ConfigService);

const SECRET = 't'.repeat(32);
const REMINDER = 'r'.repeat(32);

describe('buildTransferSweepConfig', () => {
  it.each<Record<string, string>>([
    {},
    { WARD_TRANSFER_SWEEP_SECRET: '   ' },
    { WARD_REMINDER_SWEEP_SECRET: REMINDER },
  ])('is off without a secret (%j)', (values) => {
    expect(build(values)).toEqual({ secret: null });
  });

  it('freezes the trimmed secret', () => {
    const config = build({ WARD_TRANSFER_SWEEP_SECRET: ` ${SECRET} `, WARD_REMINDER_SWEEP_SECRET: REMINDER });

    expect(config).toEqual({ secret: SECRET });
    expect(Object.isFrozen(config)).toBe(true);
  });

  it('fails for a short secret, without echoing it', () => {
    const short = 'x'.repeat(31);

    expect(() => build({ WARD_TRANSFER_SWEEP_SECRET: short })).toThrow(/at least 32 characters/);
    expect(() => build({ WARD_TRANSFER_SWEEP_SECRET: short })).not.toThrow(new RegExp(short));
  });

  it('fails when it equals the reminder sweep secret, without echoing it', () => {
    const values = { WARD_TRANSFER_SWEEP_SECRET: SECRET, WARD_REMINDER_SWEEP_SECRET: ` ${SECRET} ` };

    expect(() => build(values)).toThrow(/must differ from WARD_REMINDER_SWEEP_SECRET/);
    expect(() => build(values)).not.toThrow(new RegExp(SECRET));
  });
});
