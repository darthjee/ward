import React from 'react';
import BillReminderSettings, { buildLoadEffect } from '../../../../../../../assets/js/components/resources/accounts/pages/BillReminderSettings.jsx';
import BillReminderSettingsHelper from '../../../../../../../assets/js/components/resources/accounts/pages/helpers/BillReminderSettingsHelper.jsx';
import BillReminderSettingsController from '../../../../../../../assets/js/components/resources/accounts/pages/controllers/BillReminderSettingsController.js';
import { renderCapturingHandlers } from '../../../../../../support/renderCapturingHandlers.js';
import { renderedOutput } from '../../../../../../support/renderedOutput.js';

describe('BillReminderSettings', () => {
  it('passes the default loading state to the helper', () => {
    spyOn(BillReminderSettingsHelper, 'render').and.returnValue(React.createElement('div', null, 'reminders'));

    const page = renderedOutput(React.createElement(BillReminderSettings));

    expect(page.contains('reminders')).toBeTrue();
    expect(BillReminderSettingsHelper.render).toHaveBeenCalledWith(
      {
        loading: true,
        saving: false,
        enabled: false,
        inAppEnabled: false,
        leadDays: null,
        baseline: null,
        fieldErrors: {},
        submitError: null,
        success: false,
      },
      jasmine.objectContaining({ onSubmit: jasmine.any(Function) }),
    );
  });

  it('delegates checkbox changes to the controller', () => {
    spyOn(BillReminderSettingsController.prototype, 'edit');
    const handlers = renderCapturingHandlers(BillReminderSettings, BillReminderSettingsHelper);

    handlers.onEnabledChange({ target: { checked: true } });

    expect(BillReminderSettingsController.prototype.edit).toHaveBeenCalledWith({ enabled: true });
  });

  it('delegates in-app checkbox changes to the controller', () => {
    spyOn(BillReminderSettingsController.prototype, 'edit');
    const handlers = renderCapturingHandlers(BillReminderSettings, BillReminderSettingsHelper);

    handlers.onInAppEnabledChange({ target: { checked: true } });

    expect(BillReminderSettingsController.prototype.edit).toHaveBeenCalledWith({ inAppEnabled: true });
  });

  it('delegates select changes to the controller as a number', () => {
    spyOn(BillReminderSettingsController.prototype, 'edit');
    const handlers = renderCapturingHandlers(BillReminderSettings, BillReminderSettingsHelper);

    handlers.onLeadDaysChange({ target: { value: '14' } });

    expect(BillReminderSettingsController.prototype.edit).toHaveBeenCalledWith({ leadDays: 14 });
  });

  it('delegates submission to the controller, preventing default navigation', async () => {
    spyOn(BillReminderSettingsController.prototype, 'save').and.resolveTo();
    const handlers = renderCapturingHandlers(BillReminderSettings, BillReminderSettingsHelper);
    const fakeEvent = { preventDefault: jasmine.createSpy('preventDefault') };

    await handlers.onSubmit(fakeEvent);

    expect(fakeEvent.preventDefault).toHaveBeenCalled();
    expect(BillReminderSettingsController.prototype.save)
      .toHaveBeenCalledWith({ enabled: false, inAppEnabled: false, leadDays: null });
  });

  describe('buildLoadEffect', () => {
    it('triggers a load on the given controller', () => {
      const controller = jasmine.createSpyObj('controller', ['load']);

      buildLoadEffect(controller)();

      expect(controller.load).toHaveBeenCalled();
    });
  });
});
