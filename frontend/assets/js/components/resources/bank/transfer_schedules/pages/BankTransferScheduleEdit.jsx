import NotFound from '../../../../common/notFound/NotFound.jsx';
import PermissionDenied from '../../../../common/PermissionDenied.jsx';
import useTransferScheduleForm from './hooks/useTransferScheduleForm.js';
import BankTransferScheduleFormHelper from './helpers/BankTransferScheduleFormHelper.jsx';

/**
 * Edit scheduled transfer page (`<ui>/bank/transfer-schedules/:scheduleId/edit`); only changed fields are sent. A role without the write level sees the permission message instead of the form.
 *
 * @returns {React.ReactElement} The rendered page.
 */
export default function BankTransferScheduleEdit() {
  const {
    context, notFound, forbidden, cancelHref, state, handlers,
  } = useTransferScheduleForm({ edit: true, idPrefix: 'bank-transfer-schedule-edit-' });

  if (notFound) {
    return <NotFound orgId={context.orgId ?? null} />;
  }

  if (forbidden) {
    return <PermissionDenied />;
  }

  return BankTransferScheduleFormHelper.render(state, handlers, {
    heading: 'Edit scheduled transfer', submitLabel: 'Save', cancelHref,
  });
}
