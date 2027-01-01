import {
  blockedReason,
  type ScheduleAccount,
  type ScheduleAccountFields,
} from '../../../src/bank/transfer-schedules/schedule-account-eligibility.js';

const schedule: ScheduleAccountFields = { sourceAccountId: 1, destinationAccountId: 2, currency: 'BRL' };
const account = (fields: Partial<ScheduleAccount> = {}): ScheduleAccount => ({
  userId: 7,
  organizationId: null,
  type: 'regular',
  currency: 'BRL',
  archivedAt: null,
  ...fields,
});

describe('blockedReason', () => {
  it.each(['regular', 'debt', 'investment'])('is null for a usable pair with a %s account', (type) => {
    expect(blockedReason(schedule, account(), account({ type }))).toBeNull();
  });

  it.each(['source', 'destination'])('reports an archived %s', (side) => {
    const archived = account({ archivedAt: new Date() });

    expect(blockedReason(schedule, side === 'source' ? archived : account(), side === 'source' ? account() : archived))
      .toBe('account_archived');
  });

  it.each([
    ['a missing source', undefined, account()],
    ['a missing destination', account(), null],
    ['another user', account(), account({ userId: 8 })],
    ['another context', account(), account({ userId: null, organizationId: 3 })],
    ['a provider source', account({ type: 'provider_expense' }), account()],
    ['a credit card destination', account(), account({ type: 'credit_card' })],
  ])('reports %s as unavailable', (_case, source, destination) => {
    expect(blockedReason(schedule, source, destination)).toBe('account_unavailable');
  });

  it('reports the same account twice as unavailable', () => {
    expect(blockedReason({ ...schedule, destinationAccountId: 1 }, account(), account())).toBe('account_unavailable');
  });

  it.each([
    ['source', account({ currency: 'USD' }), account()],
    ['destination', account(), account({ currency: 'USD' })],
    ['both', account({ currency: 'USD' }), account({ currency: 'USD' })],
  ])('reports a changed currency of the %s', (_side, source, destination) => {
    expect(blockedReason(schedule, source, destination)).toBe('currency_mismatch');
  });
});
