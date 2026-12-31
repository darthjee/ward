import {
  filtersFromHash, hasActiveFilters, pageFromHash,
} from '../../../../../../../assets/js/components/resources/bank/common/pageQuery.js';

describe('pageFromHash', () => {
  [
    ['#/bank/accounts/12', 1],
    ['#/bank/accounts/12?page=3', 3],
    ['#/orgs/5/bank/accounts/12?page=7', 7],
    ['#/bank/accounts/12?page=', 1],
    ['#/bank/accounts/12?page=0', 1],
    ['#/bank/accounts/12?page=-2', 1],
    ['#/bank/accounts/12?page=abc', 1],
    ['#/bank/accounts/12?page=1.5', 1],
    ['#/bank/accounts/12?page=007', 1],
    ['#/bank/accounts/12?page=99999999999999999999', 1],
    ['', 1],
    [undefined, 1],
  ].forEach(([hash, page]) => {
    it(`reads ${page} from ${JSON.stringify(hash)}`, () => {
      expect(pageFromHash(hash)).toBe(page);
    });
  });
});

describe('filtersFromHash', () => {
  const NONE = { q: '', dateFrom: '', dateTo: '' };

  [
    ['#/bank/accounts/12', NONE],
    ['#/bank/accounts/12?page=3', NONE],
    ['', NONE],
    [undefined, NONE],
    ['#/bank/accounts/12?q=%20rent%20', { ...NONE, q: 'rent' }],
    ['#/bank/accounts/12?q=+++', NONE],
    [
      '#/orgs/5/bank/accounts/12?q=a+b%25_%26%23&date_from=2026-01-01&date_to=bad',
      { q: 'a b%_&#', dateFrom: '2026-01-01', dateTo: 'bad' },
    ],
  ].forEach(([hash, filters]) => {
    it(`reads the filters of ${JSON.stringify(hash)}`, () => {
      expect(filtersFromHash(hash)).toEqual(filters);
    });
  });
});

describe('hasActiveFilters', () => {
  it('is false without any value', () => {
    expect(hasActiveFilters({ q: ' ', dateFrom: '', dateTo: '' })).toBeFalse();
    expect(hasActiveFilters()).toBeFalse();
  });

  it('is true with any value', () => {
    expect(hasActiveFilters({ q: 'a', dateFrom: '', dateTo: '' })).toBeTrue();
    expect(hasActiveFilters({ q: '', dateFrom: '2026-01-01', dateTo: '' })).toBeTrue();
    expect(hasActiveFilters({ q: '', dateFrom: '', dateTo: '2026-01-01' })).toBeTrue();
  });
});
