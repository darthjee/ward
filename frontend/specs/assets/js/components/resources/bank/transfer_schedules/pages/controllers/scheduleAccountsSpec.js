import {
  applySourceChange, destinationOptions, sourceCurrency, sourceOptions,
} from '../../../../../../../../../assets/js/components/resources/bank/transfer_schedules/pages/controllers/scheduleAccounts.js';

const account = (id, type, currency, archivedAt = null) => ({
  id, type, currency, name: `A${id}`, archived_at: archivedAt,
});

const ACCOUNTS = [
  account(1, 'regular', 'BRL'),
  account(2, 'debt', 'BRL'),
  account(3, 'investment', 'USD'),
  account(4, 'regular', 'BRL', '2026-01-01'),
];

const values = (options) => options.groups.flatMap((group) => group.options);

describe('scheduleAccounts', () => {
  it('offers only active accounts on the new form', () => {
    const options = sourceOptions(ACCOUNTS, null);

    expect(values(options).map(([id]) => id)).toEqual(['1', '2', '3']);
    expect(options.placeholder).toBe('Choose an account');
  });

  it('limits destinations to the source currency, without the source', () => {
    expect(values(destinationOptions(ACCOUNTS, null, '1'))).toEqual([['2', 'A2']]);
  });

  it('keeps an archived current account, labelled', () => {
    const schedule = { currency: 'BRL', source_account: { id: 4, archived: true }, destination_account: { id: 3 } };

    expect(values(sourceOptions(ACCOUNTS, schedule))).toContain(['4', 'A4 (archived)']);
    expect(values(destinationOptions(ACCOUNTS, schedule, '4'))).toContain(['3', 'A3 (unavailable)']);
  });

  it('labels a null current account', () => {
    const schedule = { currency: 'BRL', source_account: null, destination_account: { id: 2 } };

    expect(sourceOptions(ACCOUNTS, schedule).placeholder).toBe('Unavailable account');
    expect(values(destinationOptions(ACCOUNTS, schedule, ''))).toEqual([['1', 'A1'], ['2', 'A2']]);
  });

  it('keeps a current account that was not loaded', () => {
    const schedule = { source_account: { id: 9, name: 'Gone', archived: false } };

    expect(sourceOptions(ACCOUNTS, schedule).extra).toEqual([['9', 'Gone (unavailable)']]);
  });

  it('falls back to the saved currency', () => {
    expect(sourceCurrency(ACCOUNTS, '3', { currency: 'BRL' })).toBe('USD');
    expect(sourceCurrency(ACCOUNTS, '', { currency: 'BRL' })).toBe('BRL');
    expect(sourceCurrency(ACCOUNTS, '', null)).toBeNull();
  });

  it('clears a destination no longer eligible', () => {
    const fields = { source_account_id: '1', destination_account_id: '2' };

    expect(applySourceChange(fields, '3', ACCOUNTS, null).destination_account_id).toBe('');
    expect(applySourceChange(fields, '2', ACCOUNTS, null).destination_account_id).toBe('');
    expect(applySourceChange(fields, '1', ACCOUNTS, null).destination_account_id).toBe('2');
  });
});
