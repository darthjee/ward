import BankErrorAlert from '../../../common/BankErrorAlert.jsx';
import AccountFormInput from '../../../common/form/AccountFormInput.jsx';
import AccountFormSelect from '../../../common/form/AccountFormSelect.jsx';
import { KIND_OPTIONS } from '../../common/categoryLabels.js';

/**
 * Render the form, or a loading notice until the fields are known.
 *
 * @param {object} state - Form state.
 * @param {object} handlers - Event handlers.
 * @param {{submitLabel: string, cancelHref: string}} options - Submit label and cancel link.
 * @returns {React.ReactElement|null} The form.
 */
function renderForm(state, handlers, { submitLabel, cancelHref }) {
  if (!state.fields) {
    return state.loadError ? null : <p className="text-muted">Loading…</p>;
  }

  return (
    <form onSubmit={handlers.onSubmit} noValidate>
      <BankErrorAlert error={state.submitError} onRetry={handlers.onRetry} onDismiss={handlers.onDismiss} />
      <AccountFormInput name="name" label="Name" state={state} onChange={handlers.onFieldChange} />
      <AccountFormSelect
        name="kind"
        label="Kind"
        options={KIND_OPTIONS}
        placeholder="Choose a kind"
        state={state}
        onChange={handlers.onFieldChange}
      />
      <button type="submit" className="btn btn-primary me-2" disabled={state.pending}>{submitLabel}</button>
      <a className="btn btn-outline-secondary" href={cancelHref}>Cancel</a>
    </form>
  );
}

/**
 * Rendering helper of the category create and edit pages.
 */
const BankCategoryFormHelper = {
  /**
   * Render a category form page.
   *
   * @param {{fields: (object|null), fieldErrors: object, submitError: (object|null),
   *   loadError: (object|null), pending: boolean, idPrefix: string}} state - Form state.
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
        {renderForm(state, handlers, options)}
      </div>
    );
  },
};

export default BankCategoryFormHelper;
