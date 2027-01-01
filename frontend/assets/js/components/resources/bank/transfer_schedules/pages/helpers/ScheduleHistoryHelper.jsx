import Button from 'react-bootstrap/cjs/Button.js';
import Table from 'react-bootstrap/cjs/Table.js';
import BankPagination from '../../../common/BankPagination.jsx';
import { ledgerPageHref } from '../../../common/detail/ledgerPageHref.js';
import { SECTION_BY_TYPE, TRANSFER_SCHEDULES_BASE } from '../../../common/sections.js';
import { formatDate } from '../../../common/dates.js';
import { contextHash } from '../../../../../../utils/context/ownerContext.js';
import { withHashQuery } from '../../../../../../utils/routing/hashQuery.js';
import { reasonLabel, stateLabel } from '../../common/scheduleLabels.js';
import { canUnskip } from '../../common/scheduleDates.js';

/**
 * Render the link to the account of a generated pair, when the pair still exists.
 *
 * @param {object} occurrence - The occurrence.
 * @param {object} context - The owner context.
 * @returns {React.ReactElement|null} The link.
 */
function renderAccountLink(occurrence, context) {
  const { transfer_id: transferId, source_account: account } = occurrence;
  const base = account ? SECTION_BY_TYPE.get(account.type) : undefined;

  if (!transferId || !base) {
    return null;
  }

  return <a href={ledgerPageHref(context, base, account.id, 1)}>View account</a>;
}

/**
 * Render the Unskip button of a skipped occurrence that may still be unskipped.
 *
 * @param {object} occurrence - The occurrence.
 * @param {object} state - Page state.
 * @param {object} handlers - `onUnskip`.
 * @returns {React.ReactElement|null} The button.
 */
function renderUnskip(occurrence, state, handlers) {
  const { canDelete, pending, data } = state;

  if (!canDelete || data.schedule.status === 'stopped' || !canUnskip(occurrence)) {
    return null;
  }

  return (
    <Button
      variant="outline-secondary"
      size="sm"
      disabled={pending}
      onClick={() => handlers.onUnskip(occurrence.nominal_date)}
    >
      Unskip
    </Button>
  );
}

/**
 * Render the history table, or the empty notice.
 *
 * @param {object} state - Page state.
 * @param {object} handlers - `onUnskip`.
 * @returns {React.ReactElement} The table or the notice.
 */
function renderTable(state, handlers) {
  const { occurrences } = state.data.history;

  if (occurrences.length === 0) {
    return <p className="text-muted">No occurrences yet.</p>;
  }

  return (
    <Table hover responsive>
      <thead>
        <tr>
          <th>Nominal date</th>
          <th>Effective date</th>
          <th>State</th>
          <th>Reason</th>
          <th className="text-end">Actions</th>
        </tr>
      </thead>
      <tbody>
        {occurrences.map((occurrence) => (
          <tr key={occurrence.nominal_date}>
            <td>{formatDate(occurrence.nominal_date)}</td>
            <td>{formatDate(occurrence.effective_date)}</td>
            <td>{stateLabel(occurrence.state)}</td>
            <td>{reasonLabel(occurrence.reason)}</td>
            <td className="text-end">
              {renderAccountLink(occurrence, state.context)}
              {renderUnskip(occurrence, state, handlers)}
            </td>
          </tr>
        ))}
      </tbody>
    </Table>
  );
}

/**
 * Rendering helper of a schedule's occurrence history.
 */
const ScheduleHistoryHelper = {
  /**
   * Render the history, newest first as served, with its pagination.
   *
   * @param {{context: object, page: number, data: {schedule: object, history: object},
   *   pending: boolean, canDelete: boolean}} state - Page state.
   * @param {{onUnskip: Function}} handlers - Row handlers.
   * @returns {React.ReactElement} The history section.
   */
  render(state, handlers) {
    const href = contextHash(state.context, `${TRANSFER_SCHEDULES_BASE}/${state.data.schedule.id}`);

    return (
      <section>
        <h2 className="h4">History</h2>
        {renderTable(state, handlers)}
        <BankPagination
          page={state.page}
          totalPages={state.data.history.pagination.total_pages}
          hrefFor={(page) => withHashQuery(href, { page: String(page) })}
        />
      </section>
    );
  },
};

export default ScheduleHistoryHelper;
