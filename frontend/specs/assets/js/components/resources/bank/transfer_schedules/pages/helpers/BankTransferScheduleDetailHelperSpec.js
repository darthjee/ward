import BankTransferScheduleDetailHelper from '../../../../../../../../../assets/js/components/resources/bank/transfer_schedules/pages/helpers/BankTransferScheduleDetailHelper.jsx';
import { renderedOutput } from '../../../../../../../../support/renderedOutput.js';

const SCHEDULE = {
  id: 7,
  source_account: null,
  destination_account: { id: 2, name: 'Savings' },
  amount: '10.00',
  currency: 'BRL',
  frequency: 'yearly',
  due_day: 5,
  due_month: 3,
  starts_on: '2027-01-01',
  ends_on: null,
  status: 'active',
  description: null,
  notes: 'My note',
  next_occurrence: null,
  blocked_reason: 'account_unavailable',
  created_at: '2027-01-01T10:00:00Z',
  updated_at: '2027-01-01T10:00:00Z',
};

function render(state = {}) {
  return renderedOutput(BankTransferScheduleDetailHelper.render({
    context: { kind: 'personal' },
    page: 1,
    data: { schedule: SCHEDULE, history: { occurrences: [], pagination: {} } },
    error: null,
    actionError: null,
    pending: false,
    confirm: null,
    canWrite: true,
    canDelete: true,
    ...state,
  }, {}));
}

describe('BankTransferScheduleDetailHelper', () => {
  it('renders every field and the blocked warning', () => {
    const page = render();

    expect(page.contains('Unavailable account → Savings')).toBeTrue();
    expect(page.contains('Blocked: An account is unavailable')).toBeTrue();
    ['From', 'To', 'Amount', 'Frequency', 'Due day', 'Due month', 'Start date', 'End date', 'Status',
      'Next occurrence', 'Description', 'Notes', 'Created', 'Updated'].forEach((label) => {
      expect(page.containsElement('dt', label)).toBeTrue();
    });
    expect(page.contains('My note')).toBeTrue();
  });

  it('shows the nominal and effective next dates', () => {
    const schedule = { ...SCHEDULE, next_occurrence: { nominal_date: '2027-01-02', effective_date: '2027-01-04' } };

    expect(render({ data: { schedule, history: { occurrences: [], pagination: {} } } }).contains('(effective ')).toBeTrue();
  });

  it('keeps the action message beside the load error', () => {
    const page = render({
      data: null,
      actionError: { kind: 'conflict', messages: ['Taken'] },
      error: { kind: 'forbidden', messages: ['Denied'] },
    });

    expect(page.containsInOrder('Taken', 'Denied')).toBeTrue();
    expect(page.contains('Loading')).toBeFalse();
    expect(render({ data: null }).contains('Loading')).toBeTrue();
  });
});
