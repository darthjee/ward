import AccountDetailHelper from '../../../common/detail/helpers/AccountDetailHelper.jsx';
import AccountHeaderHelper from '../../../common/detail/helpers/AccountHeaderHelper.jsx';
import CreditCardInfoHelper from './CreditCardInfoHelper.jsx';
import BillHistory from '../../../common/bills/BillHistory.jsx';
import { CREDIT_CARDS_BASE } from '../../../common/sections.js';

/**
 * Render the card header: the shared header under the Credit cards section, with the card
 * details.
 *
 * @param {object} header - Header state (`account`, `hasTransactions`, `actionPending`,
 *   `context`, `canManageAccounts`, `canDelete`).
 * @param {object} handlers - Action handlers.
 * @returns {React.ReactElement} The header.
 */
function renderHeader(header, handlers) {
  return AccountHeaderHelper.render({
    ...header, base: CREDIT_CARDS_BASE, details: CreditCardInfoHelper.render(header.account),
  }, handlers);
}

/**
 * Render the card's Bill history after the ledger; an undo reloads the card and its ledger.
 *
 * @param {object} account - The credit-card account.
 * @param {{onRetryLoad: Function}} handlers - Page handlers.
 * @param {{context: object}} state - Page state.
 * @returns {React.ReactElement} The Bill history.
 */
function renderAfterLedger(account, handlers, state) {
  return <BillHistory context={state.context} account={account} sourceType="credit_card" onUndone={handlers.onRetryLoad} />;
}

/**
 * Rendering helper composing the credit card detail page.
 */
const BankCreditCardDetailHelper = {
  /**
   * Render the card detail page: the shared detail page under the Credit cards section, with
   * the card header (info block) and the Bill history after the ledger. No shortcuts.
   *
   * @param {{context: object, accountId: (number|string), page: number,
   *   data: ({account: object, ledger: object}|null), loadError: (object|null),
   *   error: (object|null), form: object, actionPending: (string|null),
   *   confirmation: (object|null)}} state - Page state.
   * @param {object} handlers - Page handlers (see `buildDetailHandlers`).
   * @returns {React.ReactElement} The rendered page.
   */
  render(state, handlers) {
    return AccountDetailHelper.render(state, handlers, {
      base: CREDIT_CARDS_BASE, backLabel: 'Credit cards', renderHeader, renderAfterLedger,
    });
  },
};

export default BankCreditCardDetailHelper;
