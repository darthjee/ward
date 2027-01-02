import { useEffect, useMemo, useState } from 'react';
import BillReminderSettingsController from './controllers/BillReminderSettingsController.js';
import BillReminderSettingsHelper from './helpers/BillReminderSettingsHelper.jsx';

const INITIAL_STATE = Object.freeze({
  loading: true,
  saving: false,
  enabled: false,
  inAppEnabled: false,
  leadDays: null,
  baseline: null,
  fieldErrors: {},
  submitError: null,
  success: false,
});

/**
 * Build the mount-time load effect: triggers `controller.load()` once. Extracted as a plain
 * function so it can be exercised in tests without a React renderer.
 *
 * @param {BillReminderSettingsController} controller - The section's controller.
 * @returns {Function} Effect callback.
 */
export function buildLoadEffect(controller) {
  return () => {
    controller.load();
  };
}

/**
 * Bill-reminder settings section: lets the logged-in user turn each channel (email and in-app) of the
 * Personal bill reminders on or off and choose how many days ahead they are sent, saved independently from the profile form.
 *
 * @returns {React.ReactElement} The rendered section.
 */
export default function BillReminderSettings() {
  const [state, setState] = useState(INITIAL_STATE);
  const controller = useMemo(() => new BillReminderSettingsController(setState), []);

  useEffect(() => buildLoadEffect(controller)(), [controller]);

  return BillReminderSettingsHelper.render(state, {
    onEnabledChange: (event) => controller.edit({ enabled: event.target.checked }),
    onInAppEnabledChange: (event) => controller.edit({ inAppEnabled: event.target.checked }),
    onLeadDaysChange: (event) => controller.edit({ leadDays: Number(event.target.value) }),
    onSubmit: (event) => {
      event.preventDefault();
      return controller.save({
        enabled: state.enabled,
        inAppEnabled: state.inAppEnabled,
        leadDays: state.leadDays,
      });
    },
  });
}
