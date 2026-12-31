import NotFound from '../../../../common/notFound/NotFound.jsx';
import useAccountDetail from '../../common/detail/hooks/useAccountDetail.js';
import BankCreditCardDetailHelper from './helpers/BankCreditCardDetailHelper.jsx';
import { CREDIT_CARDS_BASE } from '../../common/sections.js';

/**
 * Credit card detail page (`<ui>/bank/credit-cards/:accountId[?page=N]`): the card header with
 * its actions and cycle info, the paginated ledger with its inline form row and the Bill
 * history of its statements. No transfer is offered. A `404` shows the Not-found view.
 *
 * @returns {React.ReactElement} The rendered page.
 */
export default function BankCreditCardDetail() {
  const {
    context, notFound, state, handlers,
  } = useAccountDetail(CREDIT_CARDS_BASE);

  if (notFound) {
    return <NotFound orgId={context.orgId ?? null} />;
  }

  return BankCreditCardDetailHelper.render(state, handlers);
}
