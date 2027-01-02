import NotFound from '../../../../common/notFound/NotFound.jsx';
import useReminderNotifications from './hooks/useReminderNotifications.js';
import BankReminderNotificationListHelper from './helpers/BankReminderNotificationListHelper.jsx';

/**
 * Personal in-app reminder inbox (`#/bank/reminder-notifications`), paginated by `?page=N`.
 * Opening the page marks nothing as read. A load `404` shows the Not-found view.
 *
 * @returns {React.ReactElement} The rendered page.
 */
export default function BankReminderNotificationList() {
  const {
    page, data, error, notFound, markError, pendingIds, handlers,
  } = useReminderNotifications();

  if (notFound) {
    return <NotFound orgId={null} />;
  }

  return BankReminderNotificationListHelper.render({
    page, data, error, markError, pendingIds,
  }, handlers);
}
