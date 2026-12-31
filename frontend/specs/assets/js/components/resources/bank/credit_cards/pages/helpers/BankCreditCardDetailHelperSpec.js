import BankCreditCardDetailHelper from '../../../../../../../../../assets/js/components/resources/bank/credit_cards/pages/helpers/BankCreditCardDetailHelper.jsx';
import {
  CARD_NOTE,
} from '../../../../../../../../../assets/js/components/resources/bank/credit_cards/pages/helpers/CreditCardInfoHelper.jsx';
import { initialLedgerForm } from '../../../../../../../../../assets/js/components/resources/bank/common/detail/hooks/useLedgerForm.js';
import BillHistoryHelper from '../../../../../../../../../assets/js/components/resources/bank/common/bills/helpers/BillHistoryHelper.jsx';
import { formatMoney } from '../../../../../../../../../assets/js/components/resources/bank/common/amounts.js';
import { renderedOutput } from '../../../../../../../../support/renderedOutput.js';

const CARD = {
  id: 4,
  name: 'Visa',
  bank_name: 'Issuer A',
  account_number: '1234',
  currency: 'BRL',
  balance: '-950.00',
  opening_balance: '0.00',
  opening_date: '2026-01-01',
  notes: null,
  archived_at: null,
  type: 'credit_card',
  credit_card: {
    closing_day: 3, due_day: 10, bills_from: '2026-01-01', show_in_calendar: false, paying_account: { id: 9, name: 'Main' },
  },
};
const LEDGER = {
  transactions: [{
    id: 1, date: '2026-05-01', amount: '-950.00', description: 'Purchase', notes: null, balance: '-950.00',
  }],
  opening: { date: '2026-01-01', amount: '0.00', balance: '0.00' },
  pagination: {
    page: 1, per_page: 50, total_pages: 2, total_count: 1,
  },
};

const PAYMENT = {
  status: 'paid', paid_on: '2026-05-09', amount: '100.00', paying_account: { id: 9, name: 'Main' }, bill: null, off_schedule: false,
};

const noop = () => undefined;
const HANDLERS = new Proxy({}, { get: () => noop });

function output(overrides = {}, account = {}) {
  return renderedOutput(BankCreditCardDetailHelper.render({
    context: { kind: 'personal' },
    accountId: '4',
    page: 1,
    data: { account: { ...CARD, ...account }, ledger: LEDGER },
    loadError: null,
    error: null,
    form: initialLedgerForm('2026-05-10'),
    actionPending: null,
    confirmation: null,
    canManageAccounts: true,
    canDelete: true,
    canWrite: true,
    ...overrides,
  }, HANDLERS));
}

function history(state) {
  return renderedOutput(BillHistoryHelper.render({
    account: CARD,
    sourceType: 'credit_card',
    page: 1,
    data: { payments: [], pagination: { total_pages: 0 } },
    error: null,
    pending: false,
    confirmation: null,
    selfHref: '#/bank/credit-cards/4',
    canUndo: true,
    ...state,
  }, HANDLERS));
}

describe('BankCreditCardDetailHelper', () => {
  it('renders the header, the card and cycle info, the ledger and the Bill history', () => {
    expect(output().containsInOrder(
      'Visa', formatMoney('-950.00', 'BRL'), 'Issuer', 'Issuer A', 'Card reference', '1234', 'Closing day', 'Due day',
      'Bills from', 'Show in Calendar', 'No', 'Default paying account', 'Main', 'Ledger', 'New transaction',
      'Purchase', 'Opening balance', 'Bill history',
    )).toBeTrue();
  });

  it('shows the note about the balance and cycle', () => {
    expect(output().contains('A negative balance is money owed on the card.')).toBeTrue();
    expect(CARD_NOTE).toContain('No statements are produced');
  });

  it('shows unset cycle values as blanks', () => {
    const page = output({}, { credit_card: null });

    expect(page.containsInOrder('Closing day', '—', 'Due day', '—')).toBeTrue();
  });

  it('offers neither Transfer nor Link as transfer', () => {
    const page = output();

    expect(page.contains('>Transfer</button>')).toBeFalse();
    expect(page.contains('Link as transfer')).toBeFalse();
  });

  it('hands the card and its source type to the Bill history', () => {
    spyOn(BillHistoryHelper, 'render').and.returnValue(null);
    output();

    expect(BillHistoryHelper.render).toHaveBeenCalledWith(
      jasmine.objectContaining({ sourceType: 'credit_card', account: jasmine.objectContaining({ id: 4 }) }),
      jasmine.any(Object),
    );
  });

  it('links back to the Credit cards list and Edit, in an organization', () => {
    const page = output({ context: { kind: 'organization', orgId: 5 } });

    expect(page.containsInOrder('href="#/orgs/5/bank/credit-cards"', '← Credit cards')).toBeTrue();
    expect(page.containsAttribute('href', '#/orgs/5/bank/credit-cards/4/edit')).toBeTrue();
  });

  it('hides Edit and Delete from a role that may not manage accounts', () => {
    const page = output({ canManageAccounts: false, canDelete: false });

    expect(page.containsAttribute('href', '#/bank/credit-cards/4/edit')).toBeFalse();
    expect(page.contains('>Archive<')).toBeFalse();
  });

  it('shows the archived banner and no inline form on an archived card', () => {
    const page = output({}, { archived_at: '2026-02-01T00:00:00.000Z' });

    expect(page.contains('This account is archived')).toBeTrue();
    expect(page.contains('New transaction')).toBeFalse();
  });

  describe('Bill history of a card', () => {
    it('shows the empty state', () => {
      expect(history().contains('No bills paid or skipped yet.')).toBeTrue();
    });

    it('lists paid and skipped statements with Undo and pagination', () => {
      const page = history({
        data: {
          payments: [
            { ...PAYMENT, id: 1, due_date: '2026-05-10' },
            { ...PAYMENT, id: 2, due_date: '2026-04-10', status: 'skipped', paid_on: null, amount: null, paying_account: null },
          ],
          pagination: { total_pages: 3 },
        },
      });

      expect(page.containsInOrder('Paid', 'Main', 'Undo', 'Skipped', 'Undo')).toBeTrue();
      expect(page.contains('page-link')).toBeTrue();
    });

    it('hides Undo when archived or not allowed', () => {
      const data = { payments: [{ ...PAYMENT, id: 1, due_date: '2026-05-10' }], pagination: { total_pages: 1 } };

      expect(history({ data, canUndo: false }).contains('>Undo<')).toBeFalse();
      expect(history({ data, account: { ...CARD, archived_at: '2026-06-01' } }).contains('>Undo<')).toBeFalse();
    });
  });
});
