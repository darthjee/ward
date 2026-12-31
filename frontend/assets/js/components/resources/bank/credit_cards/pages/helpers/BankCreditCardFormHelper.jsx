import AccountFormHelper from '../../../common/form/helpers/AccountFormHelper.jsx';
import AccountFormInput from '../../../common/form/AccountFormInput.jsx';
import ScheduleFieldsHelper from '../../../common/form/helpers/ScheduleFieldsHelper.jsx';

/** Card labels of the common fields. */
const CARD_LABELS = { bank_name: 'Issuer' };

/** Largest card reference accepted (mirrors the backend). */
const REFERENCE_MAX_LENGTH = 64;

/** Hint shown under the card reference. */
export const CARD_REFERENCE_HINT = 'A label to tell cards apart, such as the last four digits. Do not type the full card number.';

/** Help text of the statement cycle fields. */
export const CYCLE_HELP = [
  "Days 29 to 31 use the month's last day when the month is shorter.",
  'Clearing both days disables statements.',
  'Statements are only produced from the Bills from date, so leaving it empty produces none.',
  'Nothing is paid automatically.',
];

/**
 * Render the card reference input, in place of the branch and account number.
 *
 * @param {object} state - Form state.
 * @param {{onFieldChange: Function}} handlers - Field handlers.
 * @returns {React.ReactElement} The input and its hint.
 */
function renderReference(state, { onFieldChange }) {
  return (
    <>
      <AccountFormInput
        name="account_number"
        label="Card reference (optional)"
        extra={{ maxLength: REFERENCE_MAX_LENGTH }}
        state={state}
        onChange={onFieldChange}
      />
      <div className="form-text mb-3">{CARD_REFERENCE_HINT}</div>
    </>
  );
}

/**
 * Render the statement cycle fields: closing day, due day, their help text and the schedule
 * inputs.
 *
 * @param {object} state - Form state.
 * @param {{onFieldChange: Function}} handlers - Field handlers.
 * @returns {React.ReactElement} The fields.
 */
function renderCycleFields(state, handlers) {
  const { onFieldChange } = handlers;

  return (
    <fieldset>
      <legend className="h5">Statement cycle</legend>
      <AccountFormInput name="closing_day" label="Closing day" extra={{ inputMode: 'numeric' }} state={state} onChange={onFieldChange} />
      <AccountFormInput name="due_day" label="Due day" extra={{ inputMode: 'numeric' }} state={state} onChange={onFieldChange} />
      <ul className="form-text">
        {CYCLE_HELP.map((line) => <li key={line}>{line}</li>)}
      </ul>
      {ScheduleFieldsHelper.render(state, handlers)}
    </fieldset>
  );
}

/**
 * Rendering helper for the credit-card forms (create and edit).
 */
const BankCreditCardFormHelper = {
  /**
   * Render a card form page: the shared account form with the Issuer label, the card
   * reference instead of branch and account number (no CVV), no opening-balance field (a card
   * always starts at `0`) and the statement cycle fields before the notes. `type` is never
   * shown (always `credit_card` from this submenu).
   *
   * @param {object} state - Form state (see `AccountFormHelper.render`).
   * @param {object} handlers - Event handlers (see `AccountFormHelper.render`).
   * @param {{heading: string, submitLabel: string, cancelHref: string}} options - Page heading,
   *   submit label and cancel link.
   * @returns {React.ReactElement} The rendered page.
   */
  render(state, handlers, options) {
    return AccountFormHelper.render(state, handlers, {
      ...options,
      labels: CARD_LABELS,
      omitOpeningBalance: true,
      renderBankExtras: renderReference,
      renderExtraFields: renderCycleFields,
    });
  },
};

export default BankCreditCardFormHelper;
