import { type ExecutionContext, NotFoundException } from '@nestjs/common';
import { ReminderSweepGuard } from '../../../src/bank/reminders/reminder-sweep.guard.js';

const SECRET = 's'.repeat(32);

const contextWith = (header?: string | string[]): ExecutionContext => ({
  switchToHttp: () => ({ getRequest: () => ({ headers: header === undefined ? {} : { 'x-ward-sweep-secret': header } }) }),
}) as unknown as ExecutionContext;

const guard = (secret: string | null) => new ReminderSweepGuard({ secret, frontendBaseUrl: '' });

describe('ReminderSweepGuard', () => {
  it('accepts the secret', () => {
    expect(guard(SECRET).canActivate(contextWith(SECRET))).toBe(true);
  });

  it.each([
    ['no header', undefined],
    ['an empty header', ''],
    ['a wrong secret', 'w'.repeat(32)],
    ['a prefix', SECRET.slice(1)],
    ['a repeated header', [SECRET]],
  ])('answers 404 for %s', (_label, header) => {
    expect(() => guard(SECRET).canActivate(contextWith(header))).toThrow(NotFoundException);
  });

  it('answers 404 to anything when the secret is unset', () => {
    expect(() => guard(null).canActivate(contextWith(''))).toThrow(NotFoundException);
    expect(() => guard(null).canActivate(contextWith('null'))).toThrow(NotFoundException);
  });
});
