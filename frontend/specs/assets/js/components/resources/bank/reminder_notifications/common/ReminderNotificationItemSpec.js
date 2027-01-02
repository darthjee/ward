import React from 'react';
import ReminderNotificationItem from '../../../../../../../../assets/js/components/resources/bank/reminder_notifications/common/ReminderNotificationItem.jsx';
import { formatMoney } from '../../../../../../../../assets/js/components/resources/bank/common/amounts.js';
import { formatDate } from '../../../../../../../../assets/js/components/resources/bank/common/dates.js';
import { renderedOutput } from '../../../../../../../support/renderedOutput.js';

const ITEM = {
  id: 12, bill_name: 'Internet', account_name: 'Acme', nominal_date: '2027-01-10',
  amount: '99.90', currency: 'BRL', read: false,
};

function element(changes = {}, pending = false, onMarkRead = jasmine.createSpy('onMarkRead')) {
  return React.createElement(ReminderNotificationItem, {
    notification: { ...ITEM, ...changes }, pending, onMarkRead,
  });
}

function findButton(node) {
  if (Array.isArray(node)) {
    return node.map(findButton).find(Boolean);
  }
  if (!node?.props) {
    return undefined;
  }

  return node.props.onClick ? node : findButton(node.props.children);
}

describe('ReminderNotificationItem', () => {
  it('shows the snapshot and the calendar link', () => {
    const page = renderedOutput(element());

    expect(page.containsInOrder('Internet', 'Acme', formatDate('2027-01-10'))).toBeTrue();
    expect(page.contains(formatMoney('99.90', 'BRL'))).toBeTrue();
    expect(page.containsAttribute('href', '#/bank/calendar')).toBeTrue();
  });

  it('shows a missing amount as not set', () => {
    expect(renderedOutput(element({ amount: null })).contains('Amount: not set')).toBeTrue();
  });

  it('marks an unread item visually and textually', () => {
    const page = renderedOutput(element());

    expect(page.containsElement('span', 'Unread')).toBeTrue();
    expect(page.contains('list-group-item-primary')).toBeTrue();
    expect(page.contains('fw-bold')).toBeTrue();
    expect(page.contains('Mark as read')).toBeTrue();
  });

  it('shows a read item plainly', () => {
    const page = renderedOutput(element({ read: true }));

    expect(page.contains('Unread')).toBeFalse();
    expect(page.contains('list-group-item-primary')).toBeFalse();
    expect(page.contains('Mark as read')).toBeFalse();
  });

  it('disables the button while pending', () => {
    expect(renderedOutput(element({}, true)).contains('disabled')).toBeTrue();
  });

  it('marks the item only on click', () => {
    const onMarkRead = jasmine.createSpy('onMarkRead');
    const button = findButton(ReminderNotificationItem({
      notification: ITEM, pending: false, onMarkRead,
    }));

    expect(onMarkRead).not.toHaveBeenCalled();
    button.props.onClick();

    expect(onMarkRead).toHaveBeenCalledWith(12);
  });
});
