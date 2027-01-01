import {
  accountLabel, blockedLabel, frequencyLabel, reasonLabel, scheduleTitle, stateLabel, statusLabel,
} from '../../../../../../../../assets/js/components/resources/bank/transfer_schedules/common/scheduleLabels.js';

describe('scheduleLabels', () => {
  it('labels statuses, frequencies and states', () => {
    expect(['active', 'paused', 'stopped', 'x'].map(statusLabel))
      .toEqual(['Active', 'Paused', 'Stopped', 'Unknown status']);
    expect(['monthly', 'yearly', 'x'].map(frequencyLabel))
      .toEqual(['Monthly', 'Yearly', 'Unknown frequency']);
    expect(['generated', 'skipped', 'suppressed', 'failed', 'x'].map(stateLabel))
      .toEqual(['Generated', 'Skipped', 'Not generated', 'Failed', 'Unknown state']);
  });

  it('labels reasons without showing raw codes', () => {
    expect(['account_archived', 'account_unavailable', 'currency_mismatch', 'write_failed', 'x', null].map(reasonLabel))
      .toEqual([
        'An account is archived', 'An account is unavailable', 'The account currencies no longer match',
        'The transfer could not be saved', 'Unknown reason', '',
      ]);
    expect(['account_archived', 'x', null].map(blockedLabel)).toEqual(['An account is archived', 'Blocked', '']);
  });

  it('labels accounts', () => {
    expect(accountLabel({ name: 'Checking', archived: false })).toBe('Checking');
    expect(accountLabel({ name: 'Old', archived: true })).toBe('Old (archived)');
    expect(accountLabel(null)).toBe('Unavailable account');
  });

  it('titles a schedule by its description, else by its accounts', () => {
    expect(scheduleTitle({ description: 'Savings' })).toBe('Savings');
    expect(scheduleTitle({ description: null, source_account: { name: 'A' }, destination_account: null }))
      .toBe('A → Unavailable account');
  });
});
