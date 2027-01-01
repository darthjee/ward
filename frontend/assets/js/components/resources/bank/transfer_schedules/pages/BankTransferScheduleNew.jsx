import NotFound from '../../../../common/notFound/NotFound.jsx';
import PermissionDenied from '../../../../common/PermissionDenied.jsx';
import useTransferScheduleForm from './hooks/useTransferScheduleForm.js';
import BankTransferScheduleFormHelper from './helpers/BankTransferScheduleFormHelper.jsx';

/**
 * New scheduled transfer page (`<ui>/bank/transfer-schedules/new`). A role without the write level sees the permission message instead of the form.
 *
 * @returns {React.ReactElement} The rendered page.
 */
export default function BankTransferScheduleNew() {
  const {
    context, notFound, forbidden, cancelHref, state, handlers,
  } = useTransferScheduleForm({ edit: false, idPrefix: 'bank-transfer-schedule-new-' });

  if (notFound) {
    return <NotFound orgId={context.orgId ?? null} />;
  }

  if (forbidden) {
    return <PermissionDenied />;
  }

  return BankTransferScheduleFormHelper.render(state, handlers, {
    heading: 'New scheduled transfer', submitLabel: 'Create', cancelHref,
  });
}
