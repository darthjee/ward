import React from 'react';
import BankReminderNotificationList from '../../../../../../../../assets/js/components/resources/bank/reminder_notifications/pages/BankReminderNotificationList.jsx';
import BankReminderNotificationListHelper from '../../../../../../../../assets/js/components/resources/bank/reminder_notifications/pages/helpers/BankReminderNotificationListHelper.jsx';
import { renderedOutput } from '../../../../../../../support/renderedOutput.js';

describe('BankReminderNotificationList', () => {
  it('renders the loading state', () => {
    const page = renderedOutput(React.createElement(BankReminderNotificationList));

    expect(page.containsElement('h1', 'Reminders')).toBeTrue();
    expect(page.contains('Loading')).toBeTrue();
  });

  it('passes the inbox state to the helper', () => {
    spyOn(BankReminderNotificationListHelper, 'render').and.returnValue(React.createElement('div'));
    renderedOutput(React.createElement(BankReminderNotificationList));

    expect(BankReminderNotificationListHelper.render.calls.mostRecent().args[0]).toEqual({
      page: 1, data: null, error: null, markError: null, pendingIds: new Set(),
    });
  });
});
