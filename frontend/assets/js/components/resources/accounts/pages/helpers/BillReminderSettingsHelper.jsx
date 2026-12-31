import FormFieldsHelper from '../../../../common/forms/helpers/FormFieldsHelper.jsx';
import { hasChanges } from '../controllers/BillReminderSettingsController.js';

const LEAD_DAYS_OPTIONS = [3, 7, 14];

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
 * Rendering helper for the bill-reminder settings section.
 */
const BillReminderSettingsHelper = {
  /**
   * Render the section: heading, explanation, alerts and its own form with the enable checkbox,
   * the lead-time select and the save button.
   *
   * @param {{loading: boolean, saving: boolean, enabled: boolean, leadDays: (number|null),
   *   baseline: (object|null), fieldErrors: object, submitError: (string|null),
   *   success: boolean}} state - Section state.
   * @param {{onEnabledChange: Function, onLeadDaysChange: Function,
   *   onSubmit: Function}} handlers - Event handlers.
   * @returns {React.ReactElement} The rendered section.
   */
  render(state, handlers) {
    const disabled = state.loading || state.saving || state.baseline === null;

    return (
      <section className="container mt-4 mb-4">
        <h2 className="h4">Bill Reminders</h2>
        <p>Email one reminder before an unpaid bill is due. Paid, skipped and archived bills are not sent.</p>
        {renderLoading(state)}
        {FormFieldsHelper.renderSubmitError(state)}
        {FormFieldsHelper.renderSuccess(state, 'Reminder settings saved.')}
        <form onSubmit={handlers.onSubmit} noValidate>
          <div className="form-check mb-3">
            <input
              id="bill-reminders-enabled"
              type="checkbox"
              className="form-check-input"
              checked={state.enabled}
              disabled={disabled}
              onChange={handlers.onEnabledChange}
            />
            <label className="form-check-label" htmlFor="bill-reminders-enabled">Enable bill reminders</label>
          </div>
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
