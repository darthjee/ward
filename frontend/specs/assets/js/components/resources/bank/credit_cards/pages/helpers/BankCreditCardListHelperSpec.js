import BankCreditCardListHelper from '../../../../../../../../../assets/js/components/resources/bank/credit_cards/pages/helpers/BankCreditCardListHelper.jsx';
import { formatMoney } from '../../../../../../../../../assets/js/components/resources/bank/common/amounts.js';
import { classifyError } from '../../../../../../../../../assets/js/components/resources/bank/common/bankErrors.js';
import ApiError from '../../../../../../../../../assets/js/client/api/ApiError.js';
import { renderedOutput } from '../../../../../../../../support/renderedOutput.js';

const PERSONAL = { kind: 'personal' };
const ORG = { kind: 'organization', orgId: 5 };

const CARDS = [
  {
    id: 1, name: 'Amex', bank_name: 'Issuer A', account_number: '****1234', currency: 'BRL', balance: '-950.00', archived_at: null,
  },
  {
    id: 2, name: 'Master', bank_name: null, account_number: null, currency: 'JPY', balance: '-100', archived_at: '2026-01-01T00:00:00.000Z',
  },
];

const handlers = { onRetry: () => undefined, onDismiss: () => undefined };

function output(state = {}) {
  return renderedOutput(BankCreditCardListHelper.render({
    accounts: CARDS, error: null, archived: false, context: PERSONAL, canManageAccounts: true, ...state,
  }, handlers));
}

describe('BankCreditCardListHelper', () => {
  it('renders the columns', () => {
    expect(output().containsInOrder('Name', 'Issuer', 'Card reference', 'Currency', 'Current balance')).toBeTrue();
  });

  it('renders the rows in the given order with reference and balance', () => {
    expect(output().containsInOrder(
      'Amex', 'Issuer A', '****1234', 'BRL', formatMoney('-950.00', 'BRL'), 'Master', 'JPY', formatMoney('-100', 'JPY'),
    )).toBeTrue();
  });

  it('leaves a missing card reference blank', () => {
    expect(output({ accounts: [CARDS[1]] }).contains('null')).toBeFalse();
  });

  it('shows no grand total', () => {
    expect(output().contains('Total')).toBeFalse();
  });

  it('marks archived rows only', () => {
    expect(output().containsInOrder('Master', 'Archived')).toBeTrue();
    expect(output({ accounts: [CARDS[0]] }).contains('>Archived<')).toBeFalse();
  });

  it('links each row to its card detail and New card, in Personal', () => {
    const page = output();

    expect(page.containsAttribute('href', '#/bank/credit-cards/1')).toBeTrue();
    expect(page.containsInOrder('href="#/bank/credit-cards/new"', 'New card')).toBeTrue();
    expect(page.containsAttribute('href', '#/bank/credit-cards?archived=true')).toBeTrue();
  });

  it('builds the links from an organization context', () => {
    const page = output({ context: ORG, archived: true });

    expect(page.containsAttribute('href', '#/orgs/5/bank/credit-cards/1')).toBeTrue();
    expect(page.containsAttribute('href', '#/orgs/5/bank/credit-cards/new')).toBeTrue();
    expect(page.containsInOrder('href="#/orgs/5/bank/credit-cards"', 'Hide archived')).toBeTrue();
  });

  it('hides New and the empty-state create link without the manage-accounts permission', () => {
    expect(output({ canManageAccounts: false }).contains('New card')).toBeFalse();

    const empty = output({ accounts: [], canManageAccounts: false });

    expect(empty.contains('No credit cards yet')).toBeTrue();
    expect(empty.contains('Create a card')).toBeFalse();
  });

  it('renders the empty state with a create button', () => {
    const page = output({ accounts: [] });

    expect(page.containsInOrder('No credit cards yet', 'href="#/bank/credit-cards/new"', 'Create a card')).toBeTrue();
    expect(page.containsTag('table')).toBeFalse();
  });

  it('renders the loading state, and Retry on a server error', () => {
    expect(output({ accounts: null }).contains('Loading')).toBeTrue();

    const page = output({ accounts: null, error: classifyError(new ApiError(500, 'boom')) });

    expect(page.contains('Loading')).toBeFalse();
    expect(page.contains('Retry')).toBeTrue();
  });

  it('escapes the name and issuer', () => {
    const page = output({ accounts: [{ ...CARDS[0], name: '<img src=x>', bank_name: '<script>x</script>' }] });

    expect(page.containsTag('img')).toBeFalse();
    expect(page.containsTag('script')).toBeFalse();
  });
});
