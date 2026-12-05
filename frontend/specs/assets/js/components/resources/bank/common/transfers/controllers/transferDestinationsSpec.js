import {
  DESTINATION_GROUPS, eligibleDestinations, findDestination, groupDestinations,
} from '../../../../../../../../../assets/js/components/resources/bank/common/transfers/controllers/transferDestinations.js';

const SOURCE = { id: 1, name: 'Checking', type: 'regular', currency: 'BRL' };

function account(attrs) {
  return {
    id: 2, name: 'Savings', type: 'regular', currency: 'BRL', archived_at: null, ...attrs,
  };
}

describe('transferDestinations', () => {
  describe('eligibleDestinations', () => {
    it('keeps an active account of the same currency', () => {
      expect(eligibleDestinations([account()], SOURCE)).toEqual([account()]);
    });

    [
      ['another currency', { currency: 'USD' }],
      ['an archived account', { archived_at: '2026-01-01' }],
      ['the source itself', { id: 1 }],
      ['a provider expense', { type: 'provider_expense' }],
    ].forEach(([label, attrs]) => {
      it(`drops ${label}`, () => {
        expect(eligibleDestinations([account(attrs)], SOURCE)).toEqual([]);
      });
    });
  });

  describe('groupDestinations', () => {
    it('groups by type, in order, sorted by name', () => {
      const fund = account({ id: 3, name: 'Fund', type: 'investment' });
      const loan = account({ id: 4, name: 'Loan', type: 'debt' });
      const wallet = account({ id: 5, name: 'Wallet' });
      const cash = account({ id: 6, name: 'Cash' });

      expect(groupDestinations([fund, loan, wallet, cash])).toEqual([
        { type: 'regular', label: 'Accounts', accounts: [cash, wallet] },
        { type: 'debt', label: 'Debts', accounts: [loan] },
        { type: 'investment', label: 'Investments', accounts: [fund] },
      ]);
    });

    it('drops the empty groups', () => {
      expect(groupDestinations([account({ type: 'debt' })]).map((group) => group.type)).toEqual(['debt']);
    });

    it('labels the groups', () => {
      expect([...DESTINATION_GROUPS.values()]).toEqual(['Accounts', 'Debts', 'Investments']);
    });
  });

  describe('findDestination', () => {
    const groups = groupDestinations([account()]);

    it('finds an account by the select value', () => {
      expect(findDestination(groups, '2')).toEqual(account());
    });

    it('finds nothing for an empty choice', () => {
      expect(findDestination(groups, '')).toBeUndefined();
    });

    it('finds nothing before the load', () => {
      expect(findDestination(null, '2')).toBeUndefined();
    });
  });
});
