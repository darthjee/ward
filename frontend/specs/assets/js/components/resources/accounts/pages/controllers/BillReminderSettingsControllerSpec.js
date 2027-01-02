import BillReminderSettingsController, { hasChanges } from '../../../../../../../../assets/js/components/resources/accounts/pages/controllers/BillReminderSettingsController.js';
import BankClient from '../../../../../../../../assets/js/client/bank/BankClient.js';
import ApiError from '../../../../../../../../assets/js/client/api/ApiError.js';
import sessionExpiredError from '../../../../../../../support/sessionExpiredError.js';

const PERSONAL = { kind: 'personal' };
const OFF = { enabled: false, in_app_enabled: false, lead_days: 3 };
const DRAFT = { enabled: false, inAppEnabled: false, leadDays: 3 };

function draft(changes) {
  return { ...DRAFT, ...changes };
}

describe('BillReminderSettingsController', () => {
  let state;
  let client;
  let controller;

  beforeEach(() => {
    state = {
      loading: true, saving: false, enabled: false, inAppEnabled: false, leadDays: null, baseline: null,
      fieldErrors: {}, submitError: null, success: false,
    };
    client = jasmine.createSpyObj('client', ['getReminders', 'updateReminders']);
    client.getReminders.and.resolveTo(OFF);
    client.updateReminders.and.callFake(async (_context, attrs) => ({ ...attrs }));
    controller = new BillReminderSettingsController((update) => {
      state = update(state);
    }, client);
  });

  it('uses BankClient by default', () => {
    expect(new BillReminderSettingsController(jasmine.createSpy('setState')).client).toBe(BankClient);
  });

  describe('.load', () => {
    [OFF, { enabled: true, in_app_enabled: true, lead_days: 7 }].forEach((body) => {
      it(`loads ${JSON.stringify(body)} into draft and baseline`, async () => {
        client.getReminders.and.resolveTo({ ...body, email: 'x' });

        await controller.load();

        const preferences = {
          enabled: body.enabled, inAppEnabled: body.in_app_enabled, leadDays: body.lead_days,
        };

        expect(client.getReminders).toHaveBeenCalledWith(PERSONAL);
        expect(state).toEqual(jasmine.objectContaining({ ...preferences, loading: false }));
        expect(state.baseline).toEqual(preferences);
        expect(state.email).toBeUndefined();
      });
    });

    it('shows a failure, leaving nothing loaded', async () => {
      client.getReminders.and.rejectWith(new ApiError(404, 'Not Found'));

      await controller.load();

      expect(state.submitError).toBe('Not Found');
      expect(state.baseline).toBeNull();
      expect(state.loading).toBeFalse();
    });

    it('shows nothing when the session expired', async () => {
      client.getReminders.and.rejectWith(sessionExpiredError());

      await controller.load();

      expect(state.submitError).toBeNull();
      expect(state.loading).toBeFalse();
    });

    it('keeps nothing loaded on an empty response', async () => {
      client.getReminders.and.resolveTo(undefined);

      await controller.load();

      expect(state.baseline).toBeNull();
      expect(state.loading).toBeFalse();
    });
  });

  describe('.save', () => {
    beforeEach(async () => {
      await controller.load();
    });

    [[true, 3], [true, 7], [true, 14], [false, 7]].forEach(([enabled, leadDays]) => {
      it(`sends enabled ${enabled} and ${leadDays} days`, async () => {
        await controller.save(draft({ enabled, leadDays }));

        expect(client.updateReminders).toHaveBeenCalledWith(
          PERSONAL, { enabled, in_app_enabled: false, lead_days: leadDays },
        );
        expect(state.success).toBeTrue();
        expect(state.saving).toBeFalse();
      });
    });

    [
      ['email', { enabled: true }, { enabled: true, in_app_enabled: false, lead_days: 3 }],
      ['in-app', { inAppEnabled: true }, { enabled: false, in_app_enabled: true, lead_days: 3 }],
      ['lead time', { leadDays: 14 }, { enabled: false, in_app_enabled: false, lead_days: 14 }],
    ].forEach(([label, changes, body]) => {
      it(`saves a change of the ${label} alone`, async () => {
        await controller.save(draft(changes));

        expect(client.updateReminders).toHaveBeenCalledWith(PERSONAL, body);
        expect(state.baseline).toEqual(draft(changes));
      });
    });

    it('sends a disable', async () => {
      await controller.save(draft({ enabled: true }));
      await controller.save(draft());

      expect(client.updateReminders.calls.mostRecent().args[1]).toEqual(OFF);
    });

    it('sends nothing when unchanged', async () => {
      await controller.save(draft());

      expect(client.updateReminders).not.toHaveBeenCalled();
    });

    it('sends nothing while already saving', async () => {
      const first = controller.save(draft({ enabled: true }));
      await controller.save(draft({ enabled: true, leadDays: 7 }));
      await first;

      expect(client.updateReminders).toHaveBeenCalledTimes(1);
    });

    it('resets draft and baseline from the response only', async () => {
      client.updateReminders.and.resolveTo({
        enabled: true, in_app_enabled: true, lead_days: 14, other: 1,
      });

      await controller.save(draft({ enabled: true, leadDays: 7 }));

      expect(state.leadDays).toBe(14);
      expect(state.baseline).toEqual({ enabled: true, inAppEnabled: true, leadDays: 14 });
      expect(state.other).toBeUndefined();
    });

    async function failWith(error) {
      state = { ...state, enabled: true, leadDays: 7, success: true };
      client.updateReminders.and.rejectWith(error);
      await controller.save(draft({ enabled: true, leadDays: 7 }));

      expect(state).toEqual(jasmine.objectContaining({
        enabled: true, leadDays: 7, success: false, saving: false,
      }));
      expect(state.baseline).toEqual(DRAFT);
    }

    it('shows a 400 on lead_days inline', async () => {
      const message = 'lead_days must be one of the following values';

      await failWith(new ApiError(400, 'Validation failed', 'VALIDATION_FAILED', [message]));

      expect(state.fieldErrors).toEqual({ leadDays: message });
      expect(state.submitError).toBeNull();
    });

    [
      new ApiError(400, 'Validation failed', 'VALIDATION_FAILED', ['enabled must be a boolean']),
      new ApiError(400, 'Bad Request'),
      new ApiError(403, 'Forbidden'),
      new ApiError(404, 'Not Found'),
      new ApiError(500, 'Server error'),
      new TypeError('Failed to fetch'),
    ].forEach((error) => {
      it(`shows "${error.message}" (${error.status ?? 'network'}) in the alert`, async () => {
        await failWith(error);

        expect(state.submitError).toBe(error.message);
        expect(state.fieldErrors).toEqual({});
      });
    });

    it('shows nothing when the session expired', async () => {
      await failWith(sessionExpiredError());

      expect(state.submitError).toBeNull();
      expect(state.fieldErrors).toEqual({});
    });
  });

  it('sends nothing before loading', async () => {
    await controller.save(draft({ enabled: true, leadDays: 7 }));

    expect(client.updateReminders).not.toHaveBeenCalled();
  });

  describe('.edit', () => {
    it('applies the change, clearing success and field errors', () => {
      state = { ...state, success: true, fieldErrors: { leadDays: 'bad' } };

      controller.edit({ leadDays: 14 });

      expect(state).toEqual(jasmine.objectContaining({ leadDays: 14, success: false, fieldErrors: {} }));
    });
  });

  describe('hasChanges', () => {
    it('is false while nothing is loaded', () => {
      expect(hasChanges(draft({ enabled: true }), null)).toBeFalse();
    });
  });
});
