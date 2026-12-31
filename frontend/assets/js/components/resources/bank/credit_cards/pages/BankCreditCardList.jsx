import NotFound from '../../../../common/notFound/NotFound.jsx';
import useAccountList from '../../common/list/hooks/useAccountList.js';
import BankCreditCardListHelper from './helpers/BankCreditCardListHelper.jsx';

/**
 * Credit cards list page (`<ui>/bank/credit-cards`): the context's credit-card accounts,
 * sorted by name (as the API returns them), with a *Show archived* toggle (`?archived=true`).
 * A `404` (non-member organization) shows the Not-found view; a network / 5xx failure shows an
 * alert with Retry.
 *
 * @returns {React.ReactElement} The rendered page.
 */
export default function BankCreditCardList() {
  const {
    context, accounts, error, archived, notFound, canManageAccounts, handlers,
  } = useAccountList('credit_card');

  if (notFound) {
    return <NotFound orgId={context.orgId ?? null} />;
  }

  return BankCreditCardListHelper.render({
    accounts, error, archived, context, canManageAccounts,
  }, handlers);
}
