import ReminderNotificationsController from '../../../../../../../../../assets/js/components/resources/bank/reminder_notifications/pages/controllers/ReminderNotificationsController.js';
import BankClient from '../../../../../../../../../assets/js/client/bank/BankClient.js';
import ApiError from '../../../../../../../../../assets/js/client/api/ApiError.js';
import sessionExpiredError from '../../../../../../../../support/sessionExpiredError.js';

const PERSONAL = { kind: 'personal' };

describe('ReminderNotificationsController', () => {
  let callbacks;
  let client;
  let controller;

  beforeEach(() => {
    callbacks = jasmine.createSpyObj('callbacks', ['setPendingIds', 'setMarkError', 'reload']);
    client = jasmine.createSpyObj('client', ['markReminderNotificationRead']);
    client.markReminderNotificationRead.and.resolveTo({ id: 12, read: true });
    controller = new ReminderNotificationsController(callbacks, client);
  });

  function errors() {
    return callbacks.setMarkError.calls.allArgs().map(([error]) => error).filter(Boolean);
  }

  function pendingHistory() {
    return callbacks.setPendingIds.calls.allArgs().map(([ids]) => [...ids]);
  }

  it('uses BankClient by default', () => {
    expect(new ReminderNotificationsController(callbacks).client).toBe(BankClient);
  });

  it('marks the item in the Personal context and reloads', async () => {
    await controller.markRead(12);

    expect(client.markReminderNotificationRead).toHaveBeenCalledWith(PERSONAL, 12);
    expect(callbacks.reload).toHaveBeenCalledTimes(1);
    expect(pendingHistory()).toEqual([[12], []]);
    expect(errors()).toEqual([]);
  });

  it('ignores a repeated call for a pending id only', async () => {
    await Promise.all([controller.markRead(12), controller.markRead(12), controller.markRead(13)]);

    expect(client.markReminderNotificationRead).toHaveBeenCalledTimes(2);
  });

  it('clears the previous error on a new attempt', async () => {
    await controller.markRead(12);

    expect(callbacks.setMarkError).toHaveBeenCalledWith(null);
  });

  [new ApiError(404, 'Not Found'), new ApiError(403, 'Forbidden'), new TypeError('offline')]
    .forEach((error) => {
      it(`shows a visible error on a ${error.status ?? 'network'} failure, without reload`, async () => {
        client.markReminderNotificationRead.and.rejectWith(error);

        await controller.markRead(12);

        expect(errors()).toEqual([jasmine.objectContaining({ kind: 'transient' })]);
        expect(callbacks.reload).not.toHaveBeenCalled();
        expect(pendingHistory()).toEqual([[12], []]);
      });
    });

  it('keeps the message of a 404', async () => {
    client.markReminderNotificationRead.and.rejectWith(new ApiError(404, 'Not Found'));

    await controller.markRead(12);

    expect(errors()[0].message).toBe('Not Found');
  });

  it('shows nothing when the session expired', async () => {
    client.markReminderNotificationRead.and.rejectWith(sessionExpiredError());

    await controller.markRead(12);

    expect(errors()).toEqual([]);
    expect(callbacks.reload).not.toHaveBeenCalled();
  });

  it('does not reload on an empty result', async () => {
    client.markReminderNotificationRead.and.resolveTo(undefined);

    await controller.markRead(12);

    expect(errors()).toEqual([]);
    expect(callbacks.reload).not.toHaveBeenCalled();
  });
});
