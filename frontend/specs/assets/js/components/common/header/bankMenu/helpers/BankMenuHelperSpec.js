import BankMenuHelper, {
  BANK_MENU_ENTRIES,
} from '../../../../../../../../assets/js/components/common/header/bankMenu/helpers/BankMenuHelper.jsx';
import { renderedOutput } from '../../../../../../../support/renderedOutput.js';

describe('BankMenuHelper', () => {
  it('lists the Accounts, Debts, Credit cards, Investments, Providers, Scheduled transfers, Calendar then Categories entries', () => {
    expect(BANK_MENU_ENTRIES).toEqual([
      ['Accounts', '/bank/accounts'], ['Debts', '/bank/debts'], ['Credit cards', '/bank/credit-cards'],
      ['Investments', '/bank/investments'],
      ['Providers', '/bank/providers'],
      ['Scheduled transfers', '/bank/transfer-schedules'], ['Calendar', '/bank/calendar'],
      ['Categories', '/bank/categories'],
    ]);
  });

  it('builds every entry from the Personal context', () => {
    const page = renderedOutput(BankMenuHelper.render({ context: { kind: 'personal' } }));

    expect(page.containsInOrder('href="#/bank/accounts"', 'Accounts', 'href="#/bank/debts"', 'Debts', 'href="#/bank/credit-cards"', 'Credit cards', 'href="#/bank/investments"', 'Investments', 'href="#/bank/providers"', 'Providers', 'href="#/bank/transfer-schedules"', 'Scheduled transfers', 'href="#/bank/calendar"', 'Calendar', 'href="#/bank/categories"', 'Categories'))
      .toBeTrue();
  });

  it('builds the default entries from an organization context', () => {
    const page = renderedOutput(BankMenuHelper.render({ context: { kind: 'organization', orgId: 7 } }));

    expect(page.containsInOrder('href="#/orgs/7/bank/accounts"', 'href="#/orgs/7/bank/debts"', 'href="#/orgs/7/bank/credit-cards"', 'href="#/orgs/7/bank/investments"', 'href="#/orgs/7/bank/providers"'))
      .toBeTrue();
  });

  it('builds every entry from an organization context', () => {
    const page = renderedOutput(BankMenuHelper.render(
      { context: { kind: 'organization', orgId: 7 } },
      [['Accounts', '/bank/accounts'], ['Other', '/bank/other']],
    ));

    expect(page.containsInOrder('href="#/orgs/7/bank/accounts"', 'Accounts', 'href="#/orgs/7/bank/other"', 'Other'))
      .toBeTrue();
  });
});
