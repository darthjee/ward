import { ledgerPageHref } from '../../../../../../../../assets/js/components/resources/bank/common/detail/ledgerPageHref.js';

describe('ledgerPageHref', () => {
  it('builds the hash of a ledger page under the accounts section', () => {
    expect(ledgerPageHref({ kind: 'personal' }, '/bank/accounts', 12, 3)).toBe('#/bank/accounts/12?page=3');
    expect(ledgerPageHref({ kind: 'organization', orgId: 5 }, '/bank/accounts', 12, 1)).toBe('#/orgs/5/bank/accounts/12?page=1');
  });

  it('builds the hash of a ledger page under the debts section', () => {
    expect(ledgerPageHref({ kind: 'personal' }, '/bank/debts', 7, 2)).toBe('#/bank/debts/7?page=2');
    expect(ledgerPageHref({ kind: 'organization', orgId: 5 }, '/bank/debts', 7, 1)).toBe('#/orgs/5/bank/debts/7?page=1');
  });

  it('appends the non-blank filters', () => {
    const filters = { q: ' a b&# ', dateFrom: '2026-01-01', dateTo: '' };

    expect(ledgerPageHref({ kind: 'personal' }, '/bank/accounts', 12, 2, filters))
      .toBe('#/bank/accounts/12?page=2&q=a+b%26%23&date_from=2026-01-01');
    expect(ledgerPageHref({ kind: 'organization', orgId: 5 }, '/bank/debts', 7, 1, { dateTo: '2026-02-01' }))
      .toBe('#/orgs/5/bank/debts/7?page=1&date_to=2026-02-01');
  });

  it('keeps the plain page hash with blank filters', () => {
    const filters = { q: ' ', dateFrom: '', dateTo: '' };

    expect(ledgerPageHref({ kind: 'personal' }, '/bank/accounts', 12, 2, filters))
      .toBe('#/bank/accounts/12?page=2');
  });
});
