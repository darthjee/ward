import BankReminderNotificationListHelper from '../../../../../../../../../assets/js/components/resources/bank/reminder_notifications/pages/helpers/BankReminderNotificationListHelper.jsx';
import { renderedOutput } from '../../../../../../../../support/renderedOutput.js';

const ITEM = {
  id: 12, bill_name: 'Internet', account_name: 'Acme', nominal_date: '2027-01-10',
  amount: null, currency: 'BRL', read: false,
};

function data(notifications, totalPages = 1) {
  return { notifications, pagination: { total_pages: totalPages } };
}

function render(overrides = {}) {
  const state = {
    page: 1, data: null, error: null, markError: null, pendingIds: new Set(), ...overrides,
  };

  const handlers = jasmine.createSpyObj('handlers', ['onRetry', 'onDismiss', 'onDismissMark', 'onMarkRead']);

  return renderedOutput(BankReminderNotificationListHelper.render(state, handlers));
}

describe('BankReminderNotificationListHelper', () => {
  it('renders the loading state', () => {
    const page = render();

    expect(page.containsElement('h1', 'Reminders')).toBeTrue();
    expect(page.contains('Loading')).toBeTrue();
  });

  it('renders a load error with Retry instead of loading', () => {
    const page = render({ error: { kind: 'transient', message: 'Boom' } });

    expect(page.contains('Boom')).toBeTrue();
    expect(page.contains('Retry')).toBeTrue();
    expect(page.contains('Loading')).toBeFalse();
  });

  it('renders the empty state pointing to My Account', () => {
    const page = render({ data: data([]) });

    expect(page.contains('No reminders yet')).toBeTrue();
    expect(page.containsAttribute('href', '#/account/my-account')).toBeTrue();
  });

  it('renders unread and read items', () => {
    const page = render({ data: data([ITEM, { ...ITEM, id: 13, bill_name: 'Water', read: true }]) });

    expect(page.containsInOrder('Internet', 'Unread', 'Water')).toBeTrue();
  });

  it('renders a mark error, dismissible and without Retry, keeping the list', () => {
    const page = render({ data: data([ITEM]), markError: { kind: 'transient', message: 'Not Found' } });

    expect(page.containsInOrder('Not Found', 'Internet')).toBeTrue();
    expect(page.containsAttribute('aria-label', 'Close')).toBeTrue();
    expect(page.contains('Retry')).toBeFalse();
  });

  it('paginates with page links', () => {
    const page = render({ data: data([ITEM], 3) });

    expect(page.containsAttribute('href', '#/bank/reminder-notifications?page=2')).toBeTrue();
  });

  it('keeps pagination on an empty page past the end', () => {
    const page = render({ page: 5, data: data([], 2) });

    expect(page.contains('pagination')).toBeTrue();
  });
});
