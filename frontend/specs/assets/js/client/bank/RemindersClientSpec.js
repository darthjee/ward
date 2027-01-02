import RemindersClient from '../../../../../assets/js/client/bank/RemindersClient.js';
import BankClient from '../../../../../assets/js/client/bank/BankClient.js';
import { fetchSequence } from '../../../../support/fetchSequence.js';

const PERSONAL_CONTEXT = { kind: 'personal' };
const PATH = '/bank/reminders.json';

describe('RemindersClient', () => {
  let originalFetch;

  beforeEach(() => {
    originalFetch = globalThis.fetch;
    globalThis.fetch = fetchSequence([{ ok: true, status: 200, json: { enabled: true, lead_days: 7 } }]);
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  function lastCall() {
    const [path, options] = globalThis.fetch.calls.mostRecent().args;

    return { path, method: options.method, body: options.body && JSON.parse(options.body) };
  }

  describe('.getReminders', () => {
    it('gets the preferences', async () => {
      const result = await RemindersClient.getReminders(PERSONAL_CONTEXT);

      expect(lastCall()).toEqual({ path: PATH, method: 'GET', body: undefined });
      expect(result).toEqual({ enabled: true, lead_days: 7 });
    });

    it('is exposed through BankClient', () => {
      expect(BankClient.getReminders).toBe(RemindersClient.getReminders);
    });
  });

  describe('.updateReminders', () => {
    it('patches both preferences', async () => {
      await RemindersClient.updateReminders(PERSONAL_CONTEXT, { enabled: true, lead_days: 14 });

      expect(lastCall()).toEqual({ path: PATH, method: 'PATCH', body: { enabled: true, lead_days: 14 } });
    });

    it('keeps a disabled flag', async () => {
      await RemindersClient.updateReminders(PERSONAL_CONTEXT, { enabled: false, lead_days: 3 });

      expect(lastCall().body).toEqual({ enabled: false, lead_days: 3 });
    });

    it('drops extra keys', async () => {
      await RemindersClient.updateReminders(PERSONAL_CONTEXT, {
        enabled: true, lead_days: 7, email: 'someone@example.com', user_id: 1,
      });

      expect(lastCall().body).toEqual({ enabled: true, lead_days: 7 });
    });

    it('keeps the in-app flag', async () => {
      await RemindersClient.updateReminders(PERSONAL_CONTEXT, {
        enabled: false, in_app_enabled: true, lead_days: 3,
      });

      expect(lastCall().body).toEqual({ enabled: false, in_app_enabled: true, lead_days: 3 });
    });

    it('is exposed through BankClient', () => {
      expect(BankClient.updateReminders).toBe(RemindersClient.updateReminders);
    });
  });

  describe('.listReminderNotifications', () => {
    it('gets the first page by default', async () => {
      await RemindersClient.listReminderNotifications(PERSONAL_CONTEXT);

      expect(lastCall()).toEqual({
        path: '/bank/reminder-notifications.json?page=1', method: 'GET', body: undefined,
      });
    });

    it('gets the asked page', async () => {
      await RemindersClient.listReminderNotifications(PERSONAL_CONTEXT, 3);

      expect(lastCall().path).toEqual('/bank/reminder-notifications.json?page=3');
    });

    it('is exposed through BankClient', () => {
      expect(BankClient.listReminderNotifications).toBe(RemindersClient.listReminderNotifications);
    });
  });

  describe('.markReminderNotificationRead', () => {
    it('patches the item with read only', async () => {
      await RemindersClient.markReminderNotificationRead(PERSONAL_CONTEXT, 12);

      expect(lastCall()).toEqual({
        path: '/bank/reminder-notifications/12.json', method: 'PATCH', body: { read: true },
      });
    });

    it('is exposed through BankClient', () => {
      expect(BankClient.markReminderNotificationRead)
        .toBe(RemindersClient.markReminderNotificationRead);
    });
  });
});
