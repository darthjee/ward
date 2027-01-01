import NotFound from '../../../../common/notFound/NotFound.jsx';
import useScheduleDetail from './hooks/useScheduleDetail.js';
import BankTransferScheduleDetailHelper from './helpers/BankTransferScheduleDetailHelper.jsx';

/**
 * Scheduled transfer detail page (`<ui>/bank/transfer-schedules/:scheduleId`): every field, the
 * actions the status and role allow, and the occurrence history.
 *
 * @returns {React.ReactElement} The rendered page.
 */
export default function BankTransferScheduleDetail() {
  const {
    context, notFound, state, handlers,
  } = useScheduleDetail();

  if (notFound) {
    return <NotFound orgId={context.orgId ?? null} />;
  }

  return BankTransferScheduleDetailHelper.render(state, handlers);
}
