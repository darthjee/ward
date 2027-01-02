import { resolveHistoryRange, type HistoryRangeInput } from '../../../src/bank/history/history-range.js';

const ACCOUNT = { openingDate: '2026-01-01', latestDate: null, today: '2026-06-15' };

const resolve = (input: Partial<HistoryRangeInput> = {}) => resolveHistoryRange({ ...ACCOUNT, ...input });
const effective = (from: string, to: string) => ({ kind: 'effective', from, to });

describe('resolveHistoryRange', () => {
  it('defaults to the opening date and today', () => {
    expect(resolve()).toEqual(effective('2026-01-01', '2026-06-15'));
  });

  it('defaults to the latest transaction when it is after today', () => {
    expect(resolve({ latestDate: '2026-06-16' })).toEqual(effective('2026-01-01', '2026-06-16'));
    expect(resolve({ latestDate: '2026-02-01' })).toEqual(effective('2026-01-01', '2026-06-15'));
  });

  it('is empty, not reversed, for a bare request with a future opening date', () => {
    expect(resolve({ openingDate: '2026-06-16' })).toEqual({ kind: 'empty' });
  });

  it('is reversed when from is after to, even before the opening date', () => {
    expect(resolve({ from: '2026-03-02', to: '2026-03-01' })).toEqual({ kind: 'reversed' });
    expect(resolve({ from: '2025-03-02', to: '2025-03-01' })).toEqual({ kind: 'reversed' });
    expect(resolve({ from: '2026-06-16' })).toEqual({ kind: 'reversed' });
  });

  it('is empty when the range ends before the opening date', () => {
    expect(resolve({ from: '2025-01-01', to: '2025-12-31' })).toEqual({ kind: 'empty' });
    expect(resolve({ to: '2025-12-31' })).toEqual({ kind: 'empty' });
  });

  it('clamps from to the opening date', () => {
    expect(resolve({ from: '2025-01-01' })).toEqual(effective('2026-01-01', '2026-06-15'));
    expect(resolve({ from: '2025-01-01', to: '2026-01-01' })).toEqual(effective('2026-01-01', '2026-01-01'));
  });

  it('keeps an explicit range inside the account', () => {
    expect(resolve({ from: '2026-02-01', to: '2026-02-28' })).toEqual(effective('2026-02-01', '2026-02-28'));
  });
});
