import { categoryLabel } from '../controllers/categoryOptions.js';

/**
 * Rendering helper for the read-only details beneath a ledger row's description.
 */
const RowDetailsHelper = {
  /**
   * Render a transaction's category. The list includes the archived categories.
   *
   * @param {{category_id: (number|null|undefined)}} transaction - The ledger row.
   * @param {Array<object>|null} [categories] - The context's categories (`null` while
   *   unavailable).
   * @returns {React.ReactElement|null} The line, or `null` without a known category.
   */
  renderCategory(transaction, categories) {
    const category = categories?.find((entry) => entry.id === transaction.category_id);

    if (!category) {
      return null;
    }

    return (
      <div className="small text-muted text-break">
        {'Category: '}
        {categoryLabel(category)}
      </div>
    );
  },

  /**
   * Render a transaction's counterparty.
   *
   * @param {string|null} counterparty - The counterparty.
   * @returns {React.ReactElement|null} The counterparty, or `null`.
   */
  renderCounterparty(counterparty) {
    if (!counterparty) {
      return null;
    }

    return (
      <div className="small text-muted text-break" style={{ whiteSpace: 'pre-wrap' }}>
        {'Counterparty: '}
        {counterparty}
      </div>
    );
  },

  /**
   * Render a transaction's notes.
   *
   * @param {string|null} notes - The notes.
   * @returns {React.ReactElement|null} The notes, or `null`.
   */
  renderNotes(notes) {
    if (!notes) {
      return null;
    }

    return <div className="small text-muted text-break" style={{ whiteSpace: 'pre-wrap' }}>{notes}</div>;
  },
};

export default RowDetailsHelper;
