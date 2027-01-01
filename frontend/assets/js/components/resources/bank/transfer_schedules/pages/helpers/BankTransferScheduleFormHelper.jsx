import BankErrorAlert from '../../../common/BankErrorAlert.jsx';
import AccountFormInput from '../../../common/form/AccountFormInput.jsx';
import AccountFormSelect from '../../../common/form/AccountFormSelect.jsx';
import { monthName } from '../../../common/dates.js';
import ScheduleAccountSelect from '../../common/ScheduleAccountSelect.jsx';
import { FREQUENCY_LABELS } from '../../common/scheduleLabels.js';

const MONTHS = Array.from({ length: 12 }, (_value, index) => index + 1);

/**
 * Render the due month select of a yearly schedule.
 *
 * @param {object} state - Form state.
 * @param {object} handlers - Event handlers.
 * @returns {React.ReactElement|null} The select, or `null` for a monthly schedule.
 */
function renderDueMonth(state, handlers) {
  if (state.fields.frequency !== 'yearly') {
    return null;
  }

  return (
    <AccountFormSelect
      name="due_month"
      label="Due month"
      options={MONTHS.map((month) => [String(month), monthName(month)])}
      placeholder="Choose a month"
      state={state}
      onChange={handlers.onFieldChange}
    />
  );
}

/**
 * Render the accounts and the amount.
 *
 * @param {object} state - Form state.
 * @param {object} handlers - Event handlers.
 * @returns {React.ReactElement} The fields.
 */
function renderTransferFields(state, handlers) {
  const onChange = handlers.onFieldChange;

  return (
    <>
      <ScheduleAccountSelect name="source_account_id" label="From" options={state.sources} state={state} onChange={onChange} />
      <ScheduleAccountSelect name="destination_account_id" label="To" options={state.destinations} state={state} onChange={onChange} />
      <AccountFormInput
        name="amount"
        label={state.currency ? `Amount (${state.currency})` : 'Amount'}
        extra={{ inputMode: 'decimal' }}
        state={state}
        onChange={onChange}
      />
    </>
  );
}

/**
 * Render the recurrence fields, with the hint about weekends and past dates.
 *
 * @param {object} state - Form state.
 * @param {object} handlers - Event handlers.
 * @returns {React.ReactElement} The fields.
 */
function renderRecurrenceFields(state, handlers) {
  const onChange = handlers.onFieldChange;

  return (
    <>
      <AccountFormSelect
        name="frequency"
        label="Frequency"
        options={[...FREQUENCY_LABELS]}
        state={state}
        onChange={onChange}
        disabled={state.edit}
      />
      <AccountFormInput name="due_day" label="Due day" type="number" extra={{ min: 1, max: 31 }} state={state} onChange={onChange} />
      {renderDueMonth(state, handlers)}
      <AccountFormInput name="starts_on" label="Start date (optional)" type="date" state={state} onChange={onChange} />
      <AccountFormInput name="ends_on" label="End date (optional)" type="date" state={state} onChange={onChange} />
      <p className="form-text">
        A date falling on a weekend moves to the next Monday. Past dates are not created.
      </p>
    </>
  );
}

/**
 * Render the form, the stopped notice, or a loading notice until the data is known.
 *
 * @param {object} state - Form state.
 * @param {object} handlers - Event handlers.
 * @param {{submitLabel: string, cancelHref: string}} options - Submit label and cancel link.
 * @returns {React.ReactElement|null} The body.
 */
function renderForm(state, handlers, { submitLabel, cancelHref }) {
  if (state.stopped) {
    return (
      <p className="alert alert-secondary">
        This scheduled transfer is stopped and can no longer be edited.
        {' '}
        <a href={cancelHref}>View scheduled transfer</a>
      </p>
    );
  }

  if (!state.fields) {
    return state.loadError ? null : <p className="text-muted">Loading…</p>;
  }

  return (
    <form onSubmit={handlers.onSubmit} noValidate>
      {renderTransferFields(state, handlers)}
      {renderRecurrenceFields(state, handlers)}
      <AccountFormInput name="description" label="Description (optional)" state={state} onChange={handlers.onFieldChange} />
      <AccountFormInput name="notes" label="Notes (optional)" type="textarea" state={state} onChange={handlers.onFieldChange} />
      <button type="submit" className="btn btn-primary me-2" disabled={state.pending}>{submitLabel}</button>
      <a className="btn btn-outline-secondary" href={cancelHref}>Cancel</a>
    </form>
  );
}

/**
 * Rendering helper of the schedule create and edit pages.
 */
const BankTransferScheduleFormHelper = {
  /**
   * Render a schedule form page.
   *
   * @param {{fields: (object|null), stopped: boolean, currency: (string|null|undefined),
   *   sources: (object|undefined), destinations: (object|undefined), fieldErrors: object,
   *   submitError: (object|null), loadError: (object|null), pending: boolean, edit: boolean,
   *   idPrefix: string}} state - Form state.
   * @param {{onSubmit: Function, onFieldChange: Function, onRetry: Function,
   *   onDismiss: Function, onRetryLoad: Function}} handlers - Event handlers.
   * @param {{heading: string, submitLabel: string, cancelHref: string}} options - Page heading,
   *   submit label and cancel link.
   * @returns {React.ReactElement} The rendered page.
   */
  render(state, handlers, options) {
    return (
      <div className="container mt-4">
        <h1>{options.heading}</h1>
        <BankErrorAlert error={state.loadError} onRetry={handlers.onRetryLoad} />
        <BankErrorAlert error={state.submitError} onRetry={handlers.onRetry} onDismiss={handlers.onDismiss} />
        {renderForm(state, handlers, options)}
      </div>
    );
  },
};

export default BankTransferScheduleFormHelper;
