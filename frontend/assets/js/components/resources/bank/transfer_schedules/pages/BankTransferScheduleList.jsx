import NotFound from '../../../../common/notFound/NotFound.jsx';
import useScheduleList from './hooks/useScheduleList.js';
import BankTransferScheduleListHelper from './helpers/BankTransferScheduleListHelper.jsx';

/**
 * Scheduled transfers list page (`<ui>/bank/transfer-schedules`), paginated by `?page=N`. A
 * `404` (non-member organization) shows the Not-found view; a network / 5xx failure shows an
 * alert with Retry.
 *
 * @returns {React.ReactElement} The rendered page.
 */
export default function BankTransferScheduleList() {
  const {
    context, page, data, error, notFound, canWrite, handlers,
  } = useScheduleList();

  if (notFound) {
    return <NotFound orgId={context.orgId ?? null} />;
  }

  return BankTransferScheduleListHelper.render({
    context, page, data, error, canWrite,
  }, handlers);
}
