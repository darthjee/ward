import NotFound from '../../../../common/notFound/NotFound.jsx';
import PermissionDenied from '../../../../common/PermissionDenied.jsx';
import useAccountNewPage from '../../common/form/hooks/useAccountNewPage.js';
import useScheduleForm from '../../common/form/hooks/useScheduleForm.js';
import BankCreditCardNewController from './controllers/BankCreditCardNewController.js';
import { emptyCreditCardFields } from './controllers/creditCardFormFields.js';
import BankCreditCardFormHelper from './helpers/BankCreditCardFormHelper.jsx';
import { contextHash } from '../../../../../utils/context/ownerContext.js';
import { CREDIT_CARDS_BASE } from '../../common/sections.js';

/**
 * New card page (`<ui>/bank/credit-cards/new`): the currency defaults to `settings.json`'s
 * `default_currency`; when that fails the form still works, with no default and a warning.
 * Saving creates a `credit_card` account (opening balance `0`) and goes to its detail page.
 *
 * A role that may not manage accounts sees the permission message instead of the form.
 *
 * @returns {React.ReactElement} The rendered page.
 */
export default function BankCreditCardNew() {
  const page = useAccountNewPage(BankCreditCardNewController, emptyCreditCardFields(), 'bank-credit-card-new-');
  const { context, notFound, forbidden } = page;
  const { state, handlers } = useScheduleForm(page, { create: true });

  if (notFound) {
    return <NotFound orgId={context.orgId ?? null} />;
  }

  if (forbidden) {
    return <PermissionDenied />;
  }

  return BankCreditCardFormHelper.render(state, handlers, {
    heading: 'New card', submitLabel: 'Create', cancelHref: contextHash(context, CREDIT_CARDS_BASE),
  });
}
