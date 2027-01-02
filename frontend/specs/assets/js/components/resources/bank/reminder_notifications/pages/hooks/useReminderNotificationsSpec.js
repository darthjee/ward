import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import useReminderNotifications, {
  buildRemindersLoadEffect,
} from '../../../../../../../../../assets/js/components/resources/bank/reminder_notifications/pages/hooks/useReminderNotifications.js';
import ReminderNotificationsController from '../../../../../../../../../assets/js/components/resources/bank/reminder_notifications/pages/controllers/ReminderNotificationsController.js';
import ApiError from '../../../../../../../../../assets/js/client/api/ApiError.js';
import { installFakeWindow, uninstallFakeWindow } from '../../../../../../../../support/fakeWindow.js';
import { flushMicrotasks } from '../../../../../../../../support/flushMicrotasks.js';

function probe() {
  let result;
  const Probe = () => {
    result = useReminderNotifications();
    return null;
  };

  renderToStaticMarkup(React.createElement(Probe));

  return result;
}

describe('useReminderNotifications', () => {
  let callbacks;

  beforeEach(() => {
    callbacks = jasmine.createSpyObj('callbacks', ['onLoaded', 'onNotFound', 'onError']);
  });

  afterEach(() => {
    uninstallFakeWindow();
  });

  it('starts loading the first page', () => {
    expect(probe()).toEqual(jasmine.objectContaining({
      page: 1, data: null, error: null, notFound: false, markError: null, pendingIds: new Set(),
    }));
  });

  [['?page=3', 3], ['?page=0', 1], ['?page=abc', 1]].forEach(([query, page]) => {
    it(`reads page ${page} from ${query}`, () => {
      installFakeWindow({ location: { hash: `#/bank/reminder-notifications${query}` } });

      expect(probe().page).toBe(page);
    });
  });

  it('wires the handlers', () => {
    spyOn(ReminderNotificationsController.prototype, 'markRead');
    spyOn(ReminderNotificationsController.prototype, 'clearError');
    const { handlers } = probe();

    handlers.onRetry();
    handlers.onDismiss();
    handlers.onDismissMark();
    handlers.onMarkRead(12);

    expect(ReminderNotificationsController.prototype.markRead).toHaveBeenCalledWith(12);
    expect(ReminderNotificationsController.prototype.clearError).toHaveBeenCalled();
  });

  it('only lists, in the Personal context', async () => {
    const client = jasmine.createSpyObj('client', ['listReminderNotifications', 'markReminderNotificationRead']);

    client.listReminderNotifications.and.resolveTo({ id: 1 });
    buildRemindersLoadEffect(2, callbacks, client)();
    await flushMicrotasks();

    expect(client.listReminderNotifications).toHaveBeenCalledWith({ kind: 'personal' }, 2);
    expect(client.markReminderNotificationRead).not.toHaveBeenCalled();
    expect(callbacks.onLoaded).toHaveBeenCalledWith({ id: 1 });
  });

  it('reports a 404 as Not-found', async () => {
    const client = { listReminderNotifications: () => Promise.reject(new ApiError(404, 'Not found')) };

    buildRemindersLoadEffect(1, callbacks, client)();
    await flushMicrotasks();

    expect(callbacks.onNotFound).toHaveBeenCalled();
  });

  it('drops a late answer', async () => {
    const client = { listReminderNotifications: () => Promise.resolve({}) };

    buildRemindersLoadEffect(1, callbacks, client)()();
    await flushMicrotasks();

    expect(callbacks.onLoaded).not.toHaveBeenCalled();
  });
});
