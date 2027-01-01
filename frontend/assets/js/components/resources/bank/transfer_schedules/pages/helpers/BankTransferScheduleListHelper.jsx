import Table from 'react-bootstrap/cjs/Table.js';
import BankErrorAlert from '../../../common/BankErrorAlert.jsx';
import BankPagination from '../../../common/BankPagination.jsx';
import EmptyAccountList from '../../../common/list/EmptyAccountList.jsx';
import { TRANSFER_SCHEDULES_BASE } from '../../../common/sections.js';
import { formatMoney } from '../../../common/amounts.js';
import { formatDate } from '../../../common/dates.js';
import { contextHash } from '../../../../../../utils/context/ownerContext.js';
import { withHashQuery } from '../../../../../../utils/routing/hashQuery.js';
import {
  accountLabel, blockedLabel, frequencyLabel, scheduleTitle, statusLabel,
} from '../../common/scheduleLabels.js';

const NEW_LABEL = 'New scheduled transfer';

/**
 * Build the create page hash, or `null` when the caller may not write.
 *
 * @param {{context: object, canWrite: boolean}} state - Page state.
 * @param {object} state.context - The owner context.
 * @param {boolean} state.canWrite - Whether the role may create schedules.
 * @returns {string|null} The hash.
 */
function newHref({ context, canWrite }) {
  return canWrite ? contextHash(context, `${TRANSFER_SCHEDULES_BASE}/new`) : null;
}

/**
 * Render the page header with the create button.
 *
 * @param {object} state - Page state.
 * @returns {React.ReactElement} The header.
 */
function renderHeader(state) {
  const href = newHref(state);

  return (
    <div className="d-flex flex-wrap align-items-center gap-2 mb-3">
      <h1 className="me-auto mb-0">Scheduled transfers</h1>
      {href && <a className="btn btn-primary" href={href}>{NEW_LABEL}</a>}
    </div>
  );
}

/**
 * Render one schedule row.
 *
 * @param {object} schedule - The schedule.
 * @param {object} context - The owner context.
 * @returns {React.ReactElement} The row.
 */
function renderRow(schedule, context) {
  const blocked = blockedLabel(schedule.blocked_reason);
  const next = schedule.next_occurrence;

  return (
    <tr key={schedule.id}>
      <td className="text-break">
        <a href={contextHash(context, `${TRANSFER_SCHEDULES_BASE}/${schedule.id}`)}>{scheduleTitle(schedule)}</a>
      </td>
      <td className="text-break">{accountLabel(schedule.source_account)}</td>
      <td className="text-break">{accountLabel(schedule.destination_account)}</td>
      <td className="text-end">{formatMoney(schedule.amount, schedule.currency)}</td>
      <td>{frequencyLabel(schedule.frequency)}</td>
      <td>{next ? formatDate(next.nominal_date) : '—'}</td>
      <td>
        {statusLabel(schedule.status)}
        {blocked && <span className="badge text-bg-warning ms-2">{`Blocked: ${blocked}`}</span>}
      </td>
    </tr>
  );
}

/**
 * Render the schedules table, or the empty state.
 *
 * @param {object} state - Page state.
 * @returns {React.ReactElement} The table or the empty state.
 */
function renderSchedules(state) {
  const schedules = state.data.transfer_schedules;

  if (schedules.length === 0) {
    return <EmptyAccountList message="No scheduled transfers yet" href={newHref(state)} label={NEW_LABEL} />;
  }

  return (
    <Table hover responsive>
      <thead>
        <tr>
          <th>Description</th>
          <th>From</th>
          <th>To</th>
          <th className="text-end">Amount</th>
          <th>Frequency</th>
          <th>Next date</th>
          <th>Status</th>
        </tr>
      </thead>
      <tbody>{schedules.map((schedule) => renderRow(schedule, state.context))}</tbody>
    </Table>
  );
}

/**
 * Render the body: the schedules once loaded, a loading notice otherwise.
 *
 * @param {object} state - Page state.
 * @returns {React.ReactElement|null} The body.
 */
function renderBody(state) {
  if (state.data) {
    return renderSchedules(state);
  }

  return state.error ? null : <p className="text-muted">Loading…</p>;
}

/**
 * Rendering helper for the scheduled transfers list page.
 */
const BankTransferScheduleListHelper = {
  /**
   * Render the list: header with **New scheduled transfer**, load error alert, table (or empty
   * state) and pagination.
   *
   * @param {{context: object, page: number, data: (object|null), error: (object|null),
   *   canWrite: boolean}} state - Page state.
   * @param {{onRetry: Function, onDismiss: Function}} handlers - Alert handlers.
   * @returns {React.ReactElement} The rendered page.
   */
  render(state, handlers) {
    const listHash = contextHash(state.context, TRANSFER_SCHEDULES_BASE);

    return (
      <div className="container mt-4">
        {renderHeader(state)}
        <BankErrorAlert error={state.error} onRetry={handlers.onRetry} onDismiss={handlers.onDismiss} />
        {renderBody(state)}
        <BankPagination
          page={state.page}
          totalPages={state.data?.pagination.total_pages}
          hrefFor={(page) => withHashQuery(listHash, { page: String(page) })}
        />
      </div>
    );
  },
};

export default BankTransferScheduleListHelper;
