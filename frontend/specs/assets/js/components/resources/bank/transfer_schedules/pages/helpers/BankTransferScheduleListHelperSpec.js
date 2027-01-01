import BankTransferScheduleListHelper from '../../../../../../../../../assets/js/components/resources/bank/transfer_schedules/pages/helpers/BankTransferScheduleListHelper.jsx';
import { renderedOutput } from '../../../../../../../../support/renderedOutput.js';

const HANDLERS = { onRetry: Function.prototype, onDismiss: Function.prototype };

const SCHEDULE = {
  id: 7,
  source_account: { id: 3, name: 'Checking', archived: false },
  destination_account: { id: 4, name: 'Savings', archived: true },
  amount: '150.00',
  currency: 'BRL',
  description: null,
  frequency: 'monthly',
  status: 'active',
  next_occurrence: { nominal_date: '2027-01-05', effective_date: '2027-01-05' },
  blocked_reason: null,
};

function render(state = {}) {
  return renderedOutput(BankTransferScheduleListHelper.render({
    context: { kind: 'organization', orgId: 5 },
    page: 1,
    data: { transfer_schedules: [SCHEDULE], pagination: { total_pages: 1 } },
    error: null,
    canWrite: true,
    ...state,
  }, HANDLERS));
}

describe('BankTransferScheduleListHelper', () => {
  it('renders a row linking to the detail', () => {
    const page = render();

    expect(page.containsAttribute('href', '#/orgs/5/bank/transfer-schedules/7')).toBeTrue();
    expect(page.containsInOrder('Checking → Savings (archived)', '150', 'Monthly', '2027', 'Active')).toBeTrue();
    expect(page.contains('Blocked')).toBeFalse();
  });

  it('shows a dash without a next date, and the blocked warning', () => {
    const page = render({
      data: {
        transfer_schedules: [{ ...SCHEDULE, next_occurrence: null, blocked_reason: 'account_archived' }],
        pagination: { total_pages: 1 },
      },
    });

    expect(page.containsElement('td', '—')).toBeTrue();
    expect(page.containsElement('span', 'Blocked: An account is archived')).toBeTrue();
  });

  it('escapes user text', () => {
    const page = render({
      data: { transfer_schedules: [{ ...SCHEDULE, description: '<b>x</b>' }], pagination: { total_pages: 1 } },
    });

    expect(page.containsTag('b>')).toBeFalse();
  });

  it('renders the empty state, with the create button only for writers', () => {
    const data = { transfer_schedules: [], pagination: { total_pages: 0 } };

    expect(render({ data }).containsAttribute('href', '#/orgs/5/bank/transfer-schedules/new')).toBeTrue();
    expect(render({ data }).contains('No scheduled transfers yet')).toBeTrue();
    expect(render({ data, canWrite: false }).contains('New scheduled transfer')).toBeFalse();
  });

  it('paginates by the hash page', () => {
    const page = render({ data: { transfer_schedules: [SCHEDULE], pagination: { total_pages: 3 } } });

    expect(page.containsAttribute('href', '#/orgs/5/bank/transfer-schedules?page=2')).toBeTrue();
  });

  it('shows the error with Retry instead of loading', () => {
    const page = render({ data: null, error: { kind: 'transient', message: 'Boom' } });

    expect(page.contains('Boom')).toBeTrue();
    expect(page.contains('Retry')).toBeTrue();
    expect(page.contains('Loading')).toBeFalse();
  });
});
