import BankErrorAlert from '../../../common/BankErrorAlert.jsx';
import BankPagination from '../../../common/BankPagination.jsx';
import EmptyAccountList from '../../../common/list/EmptyAccountList.jsx';
import { REMINDER_NOTIFICATIONS_BASE } from '../../../common/sections.js';
import { withHashQuery } from '../../../../../../utils/routing/hashQuery.js';
import ReminderNotificationItem from '../../common/ReminderNotificationItem.jsx';

/**
 * Render the inbox items, or the empty state.
 *
 * @param {{data: object, pendingIds: Set<number>}} state - Page state.
 * @param {{onMarkRead: Function}} handlers - Item handlers.
 * @returns {React.ReactElement} The list or the empty state.
 */
function renderNotifications({ data, pendingIds }, handlers) {
  if (data.notifications.length === 0) {
    return (
      <EmptyAccountList
        message="No reminders yet. Turn on in-app reminders on My Account."
        href="#/account/my-account"
        label="Reminder settings"
      />
    );
  }

  return (
    <ul className="list-group mb-3">
      {data.notifications.map((notification) => (
        <ReminderNotificationItem
          key={notification.id}
          notification={notification}
          pending={pendingIds.has(notification.id)}
          onMarkRead={handlers.onMarkRead}
        />
      ))}
    </ul>
  );
}

/**
 * Render the body: the items once loaded, a loading notice otherwise.
 *
 * @param {{data: (object|null), error: (object|null), pendingIds: Set<number>}} state - Page state.
 * @param {{onMarkRead: Function}} handlers - Item handlers.
 * @returns {React.ReactElement|null} The body.
 */
function renderBody(state, handlers) {
  if (state.data) {
    return renderNotifications(state, handlers);
  }

  return state.error ? null : <p className="text-muted">Loading…</p>;
}

/**
 * Rendering helper for the in-app reminder inbox page.
 */
const BankReminderNotificationListHelper = {
  /**
   * Render the inbox: heading, load and mark error alerts, items (or empty state) and
   * pagination.
   *
   * @param {{page: number, data: (object|null), error: (object|null), markError: (object|null),
   *   pendingIds: Set<number>}} state - Page state.
   * @param {{onRetry: Function, onDismiss: Function, onDismissMark: Function,
   *   onMarkRead: Function}} handlers - Event handlers.
   * @returns {React.ReactElement} The rendered page.
   */
  render(state, handlers) {
    return (
      <div className="container mt-4">
        <h1 className="mb-3">Reminders</h1>
        <BankErrorAlert error={state.error} onRetry={handlers.onRetry} onDismiss={handlers.onDismiss} />
        <BankErrorAlert error={state.markError} onDismiss={handlers.onDismissMark} />
        {renderBody(state, handlers)}
        <BankPagination
          page={state.page}
          totalPages={state.data?.pagination.total_pages}
          hrefFor={(page) => withHashQuery(`#${REMINDER_NOTIFICATIONS_BASE}`, { page: String(page) })}
        />
      </div>
    );
  },
};

export default BankReminderNotificationListHelper;
