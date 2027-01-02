import FormFieldsHelper from '../../../../common/forms/helpers/FormFieldsHelper.jsx';
import { hasChanges } from '../controllers/BillReminderSettingsController.js';

const LEAD_DAYS_OPTIONS = [3, 7, 14];
const INTRO = 'Choose how Ward tries to remind you once before an unpaid bill is due.'
  + ' Paid, skipped and archived bills are not included.';

/**
 * Render the loading line, while the preferences are being fetched.
 *
 * @param {{loading: boolean}} state - Section state.
 * @returns {React.ReactElement|null} The line, or `null` once loading finished.
 */
function renderLoading(state) {
  if (!state.loading) {
    return null;
  }

  return <p className="text-muted">Loading reminder settings</p>;
}

/**
 * Render the lead-time select, with its inline error. An empty placeholder is only offered while
 * nothing was loaded, so that no option looks like the server's answer.
 *
 * @param {object} state - Section state.
 * @param {boolean} disabled - Whether the control is disabled.
 * @param {Function} onChange - Change handler.
 * @returns {React.ReactElement} The labeled select.
 */
function renderLeadDays(state, disabled, onChange) {
  const error = state.fieldErrors?.leadDays;

  return (
    <div className="mb-3">
      <label className="form-label" htmlFor="bill-reminders-lead-days">Days before the due date</label>
      <select
        id="bill-reminders-lead-days"
        className={`form-select${error ? ' is-invalid' : ''}`}
        value={state.leadDays ?? ''}
        disabled={disabled}
        onChange={onChange}
      >
        {state.baseline === null && <option value="" />}
        {LEAD_DAYS_OPTIONS.map((days) => <option key={days} value={days}>{`${days} days`}</option>)}
      </select>
      {error && <div className="invalid-feedback">{error}</div>}
    </div>
  );
}

/**
 * Render one channel checkbox.
 *
 * @param {{id: string, label: string, checked: boolean, disabled: boolean,
 *   onChange: Function}} options - The control's settings.
 * @returns {React.ReactElement} The labeled checkbox.
 */
function renderCheckbox({ id, label, checked, disabled, onChange }) {
  return (
    <div className="form-check mb-3">
      <input
        id={id}
        type="checkbox"
        className="form-check-input"
        checked={checked}
        disabled={disabled}
        onChange={onChange}
      />
      <label className="form-check-label" htmlFor={id}>{label}</label>
    </div>
  );
}

/**
 * Rendering helper for the bill-reminder settings section.
 */
const BillReminderSettingsHelper = {
  /**
   * Render the section: heading, explanation, alerts and its own form with one checkbox per
   * channel, the shared lead-time select and the save button.
   *
   * @param {{loading: boolean, saving: boolean, enabled: boolean, inAppEnabled: boolean,
   *   leadDays: (number|null), baseline: (object|null), fieldErrors: object, submitError: (string|null),
   *   success: boolean}} state - Section state.
   * @param {{onEnabledChange: Function, onInAppEnabledChange: Function,
   *   onLeadDaysChange: Function, onSubmit: Function}} handlers - Event handlers.
   * @returns {React.ReactElement} The rendered section.
   */
  render(state, handlers) {
    const disabled = state.loading || state.saving || state.baseline === null;

    return (
      <section className="container mt-4 mb-4">
        <h2 className="h4">Bill Reminders</h2>
        <p>{INTRO}</p>
        {renderLoading(state)}
        {FormFieldsHelper.renderSubmitError(state)}
        {FormFieldsHelper.renderSuccess(state, 'Reminder settings saved.')}
        <form onSubmit={handlers.onSubmit} noValidate>
          {renderCheckbox({
            id: 'bill-reminders-enabled',
            label: 'Email',
            checked: state.enabled,
            disabled,
            onChange: handlers.onEnabledChange,
          })}
          {renderCheckbox({
            id: 'bill-reminders-in-app-enabled',
            label: 'In-app',
            checked: state.inAppEnabled,
            disabled,
            onChange: handlers.onInAppEnabledChange,
          })}
          {renderLeadDays(state, disabled, handlers.onLeadDaysChange)}
          <button
            type="submit"
            className="btn btn-primary"
            disabled={disabled || !hasChanges(state, state.baseline)}
          >
            Save reminder settings
          </button>
        </form>
      </section>
    );
  },
};

export default BillReminderSettingsHelper;
