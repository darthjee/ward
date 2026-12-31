import Table from 'react-bootstrap/cjs/Table.js';
import BankErrorAlert from '../../../common/BankErrorAlert.jsx';
import { formatMoney } from '../../../common/amounts.js';
import ArchivedBadge from '../../../common/list/ArchivedBadge.jsx';
import AccountListHeader from '../../../common/list/AccountListHeader.jsx';
import EmptyAccountList from '../../../common/list/EmptyAccountList.jsx';
import { CREDIT_CARDS_BASE as LIST_PATH } from '../../../common/sections.js';
import { contextHash } from '../../../../../../utils/context/ownerContext.js';

/**
 * Render one card row; the whole row links to the card detail page.
 *
 * @param {object} card - The credit-card account.
 * @param {object} context - The active owner context.
 * @returns {React.ReactElement} The row.
 */
function renderRow(card, context) {
  return (
    <tr key={card.id} className={`position-relative${card.archived_at ? ' text-muted' : ''}`}>
      <td className="text-break">
        <a className="stretched-link" href={contextHash(context, `${LIST_PATH}/${card.id}`)}>{card.name}</a>
        <ArchivedBadge account={card} />
      </td>
      <td className="text-break">{card.bank_name}</td>
      <td className="text-break">{card.account_number}</td>
      <td>{card.currency}</td>
      <td className="text-end text-nowrap">{formatMoney(card.balance, card.currency)}</td>
    </tr>
  );
}

/**
 * Render the cards table, or the empty state.
 *
 * @param {Array<object>} cards - The cards, sorted by name.
 * @param {object} context - The active owner context.
 * @param {boolean} canCreate - Whether the caller's role may create accounts (the empty state
 *   shows its create link only then).
 * @returns {React.ReactElement} The table or the empty state.
 */
function renderCards(cards, context, canCreate) {
  if (cards.length === 0) {
    return (
      <EmptyAccountList
        message="No credit cards yet"
        href={canCreate ? contextHash(context, `${LIST_PATH}/new`) : null}
        label="Create a card"
      />
    );
  }

  return (
    <Table hover responsive>
      <thead>
        <tr>
          <th>Name</th>
          <th>Issuer</th>
          <th>Card reference</th>
          <th>Currency</th>
          <th className="text-end">Current balance</th>
        </tr>
      </thead>
      <tbody>{cards.map((card) => renderRow(card, context))}</tbody>
    </Table>
  );
}

/**
 * Render the body: the cards once loaded, a loading notice otherwise.
 *
 * @param {{accounts: (Array<object>|null), error: (object|null), context: object,
 *   canManageAccounts: boolean}} state - Page state.
 * @returns {React.ReactElement|null} The body.
 */
function renderBody({
  accounts, error, context, canManageAccounts,
}) {
  if (accounts) {
    return renderCards(accounts, context, canManageAccounts);
  }

  return error ? null : <p className="text-muted">Loading…</p>;
}

/**
 * Rendering helper for the Credit cards list page.
 */
const BankCreditCardListHelper = {
  /**
   * Render the Credit cards list: the header with the *Show archived* toggle and **New card**,
   * the error alert and the cards table — name, issuer, masked card reference, currency,
   * current balance (no grand total, since currencies may differ).
   *
   * @param {{accounts: (Array<object>|null), error: (object|null), archived: boolean,
   *   context: object, canManageAccounts: boolean}} state - The loaded cards, the classified
   *   error, the archived filter and the active owner context.
   * @param {{onRetry: Function, onDismiss: Function}} handlers - Alert handlers.
   * @returns {React.ReactElement} The rendered page.
   */
  render(state, handlers) {
    return (
      <div className="container mt-4">
        <AccountListHeader
          title="Credit cards"
          base={LIST_PATH}
          context={state.context}
          archived={state.archived}
          canCreate={state.canManageAccounts}
          newLabel="New card"
        />
        <BankErrorAlert error={state.error} onRetry={handlers.onRetry} onDismiss={handlers.onDismiss} />
        {renderBody(state)}
      </div>
    );
  },
};

export default BankCreditCardListHelper;
