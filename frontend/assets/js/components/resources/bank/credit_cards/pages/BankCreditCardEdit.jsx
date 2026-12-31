import NotFound from '../../../../common/notFound/NotFound.jsx';
import PermissionDenied from '../../../../common/PermissionDenied.jsx';
import useAccountEditPage from '../../common/form/hooks/useAccountEditPage.js';
import useScheduleForm from '../../common/form/hooks/useScheduleForm.js';
import BankCreditCardEditController from './controllers/BankCreditCardEditController.js';
import { creditCardFieldsFromAccount } from './controllers/creditCardFormFields.js';
import BankCreditCardFormHelper from './helpers/BankCreditCardFormHelper.jsx';
import { contextHash } from '../../../../../utils/context/ownerContext.js';
import { CREDIT_CARDS_BASE } from '../../common/sections.js';

/**
 * Edit card page (`<ui>/bank/credit-cards/:accountId/edit`): prefilled from the card and ledger
 * page 1, whose `total_count` locks the currency once the card has transactions. A currency
 * change clears a default paying account in another currency. An archived card can only be
 * renamed. A `409` shows its message and reloads.
 *
 * A role that may not manage accounts sees the permission message instead of the form.
 *
 * @returns {React.ReactElement} The rendered page.
 */
export default function BankCreditCardEdit() {
  const page = useAccountEditPage(BankCreditCardEditController, {
    base: CREDIT_CARDS_BASE, fieldsFrom: creditCardFieldsFromAccount, idPrefix: 'bank-credit-card-edit-',
  });
  const {
    context, notFound, forbidden, accountId, account,
  } = page;
  const { state, handlers } = useScheduleForm(page, { clearMismatched: true });

  if (notFound) {
    return <NotFound orgId={context.orgId ?? null} />;
  }

  if (forbidden) {
    return <PermissionDenied />;
  }

  return BankCreditCardFormHelper.render(state, handlers, {
    heading: account?.archived_at ? 'Rename card' : 'Edit card',
    submitLabel: 'Save',
    cancelHref: contextHash(context, `${CREDIT_CARDS_BASE}/${accountId}`),
  });
}
