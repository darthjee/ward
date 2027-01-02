import Button from 'react-bootstrap/cjs/Button.js';
import { formatMoney } from '../../common/amounts.js';
import { formatDate } from '../../common/dates.js';
import { CALENDAR_BASE } from '../../common/sections.js';

/**
 * Render the "Mark as read" button of an unread item.
 *
 * @param {{id: number, read: boolean}} notification - The item.
 * @param {boolean} pending - Whether its mark request is running.
 * @param {Function} onMarkRead - Called with the item id.
 * @returns {React.ReactElement|null} The button, or `null` for a read item.
 */
function renderMarkButton(notification, pending, onMarkRead) {
  if (notification.read) {
    return null;
  }

  return (
    <Button variant="outline-primary" size="sm" disabled={pending} onClick={() => onMarkRead(notification.id)}>
      Mark as read
    </Button>
  );
}

/**
 * One item of the in-app reminder inbox: the delivered snapshot, a calendar link and, while
 * unread, a highlight, an "Unread" badge and the "Mark as read" button.
 *
 * @param {object} props - Component props.
 * @param {{id: number, bill_name: string, account_name: string, nominal_date: string,
 *   amount: (string|null), currency: string, read: boolean}} props.notification - The item.
 * @param {boolean} props.pending - Whether its mark request is running.
 * @param {Function} props.onMarkRead - Called with the item id.
 * @returns {React.ReactElement} The list item.
 */
export default function ReminderNotificationItem({ notification, pending, onMarkRead }) {
  const {
    bill_name: billName, account_name: accountName, nominal_date: nominalDate, amount, currency, read,
  } = notification;

  return (
    <li className={`list-group-item${read ? '' : ' list-group-item-primary'}`}>
      <div className="d-flex align-items-center gap-2">
        <span className={`me-auto text-break${read ? '' : ' fw-bold'}`}>{billName}</span>
        {!read && <span className="badge text-bg-primary">Unread</span>}
      </div>
      <div className="text-break">{accountName}</div>
      <div>{`Due ${formatDate(nominalDate)}`}</div>
      <div>{`Amount: ${amount === null ? 'not set' : formatMoney(amount, currency)}`}</div>
      <div className="d-flex flex-wrap align-items-center gap-2 mt-2">
        <a className="me-auto" href={`#${CALENDAR_BASE}`}>Open calendar</a>
        {renderMarkButton(notification, pending, onMarkRead)}
      </div>
    </li>
  );
}
