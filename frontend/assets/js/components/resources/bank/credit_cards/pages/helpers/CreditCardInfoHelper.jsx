import DetailEntry from '../../../common/detail/DetailEntry.jsx';
import ScheduleInfoHelper from '../../../common/detail/helpers/ScheduleInfoHelper.jsx';
import { formatDate } from '../../../common/dates.js';

/** Short note shown under the card's cycle info. */
export const CARD_NOTE = 'A negative balance is money owed on the card. Days 29 to 31 use the '
  + "month's last day when the month is shorter. No statements are produced without both the "
  + 'closing day and the due day.';

/**
 * Render the common fields of a card: issuer, card reference, currency, opening date and notes.
 *
 * @param {object} account - The credit-card account.
 * @returns {React.ReactElement} The definition list.
 */
function renderAccountFields(account) {
  return (
    <dl className="row">
      <DetailEntry label="Issuer" value={account.bank_name} />
      <DetailEntry label="Card reference" value={account.account_number} />
      <DetailEntry label="Currency" value={account.currency} />
      <DetailEntry label="Opening date" value={formatDate(account.opening_date)} />
      <DetailEntry label="Notes" value={account.notes} />
    </dl>
  );
}

/**
 * Render the statement cycle block: closing day, due day and the schedule values.
 *
 * @param {object} account - The credit-card account.
 * @returns {React.ReactElement} The definition list.
 */
function renderCycleFields(account) {
  const card = account.credit_card ?? {};

  return (
    <dl className="row" aria-label="Statement cycle">
      <DetailEntry label="Closing day" value={card.closing_day ? String(card.closing_day) : ''} />
      <DetailEntry label="Due day" value={card.due_day ? String(card.due_day) : ''} />
      {ScheduleInfoHelper.render(account.credit_card)}
    </dl>
  );
}

/**
 * Render the note about the balance and the cycle.
 *
 * @returns {React.ReactElement} The note.
 */
function renderNote() {
  return <p className="small text-muted">{CARD_NOTE}</p>;
}

/**
 * Rendering helper for the card details shown in the credit card detail header.
 */
const CreditCardInfoHelper = {
  /**
   * Render the card's details: its common fields, then the statement cycle block and a short
   * note. Unset values show `—`.
   *
   * @param {object} account - The credit-card account (with its `credit_card` object).
   * @returns {React.ReactElement} The details.
   */
  render(account) {
    return (
      <>
        {renderAccountFields(account)}
        <h2 className="h5">Statement cycle</h2>
        {renderCycleFields(account)}
        {renderNote()}
      </>
    );
  },
};

export default CreditCardInfoHelper;
