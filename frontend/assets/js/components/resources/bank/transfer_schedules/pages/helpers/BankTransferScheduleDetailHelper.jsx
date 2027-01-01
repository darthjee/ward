import BankErrorAlert from '../../../common/BankErrorAlert.jsx';
import ConfirmModal from '../../../common/ConfirmModal.jsx';
import { formatMoney } from '../../../common/amounts.js';
import { formatDate, monthName } from '../../../common/dates.js';
import ScheduleActions from '../../common/ScheduleActions.jsx';
import {
  accountLabel, blockedLabel, frequencyLabel, scheduleTitle, statusLabel,
} from '../../common/scheduleLabels.js';
import ScheduleHistoryHelper from './ScheduleHistoryHelper.jsx';

const DASH = '—';

/** Title, confirm button and warning of each action that asks for confirmation. */
const CONFIRMATIONS = new Map([
  ['stop', {
    title: 'Stop scheduled transfer',
    label: 'Stop',
    text: 'Stop this scheduled transfer? It cannot be resumed. Existing transfers are kept.',
  }],
  ['delete', {
    title: 'Delete scheduled transfer',
    label: 'Delete',
    text: 'Delete this scheduled transfer and its history? Existing transfers are kept.',
  }],
]);

/**
 * Describe the next occurrence.
 *
 * @param {{nominal_date: string, effective_date: string}|null} next - The next occurrence.
 * @returns {string} The nominal and effective dates, or a dash.
 */
function nextText(next) {
  return next
    ? `${formatDate(next.nominal_date)} (effective ${formatDate(next.effective_date)})`
    : DASH;
}

/**
 * List every field of a schedule as `[label, text]` pairs.
 *
 * @param {object} schedule - The schedule.
 * @returns {Array<Array<string>>} The pairs.
 */
function fieldRows(schedule) {
  return [
    ['From', accountLabel(schedule.source_account)],
    ['To', accountLabel(schedule.destination_account)],
    ['Amount', formatMoney(schedule.amount, schedule.currency)],
    ['Frequency', frequencyLabel(schedule.frequency)],
    ['Due day', String(schedule.due_day)],
    ['Due month', monthName(schedule.due_month) || DASH],
    ['Start date', formatDate(schedule.starts_on)],
    ['End date', formatDate(schedule.ends_on) || DASH],
    ['Status', statusLabel(schedule.status)],
    ['Next occurrence', nextText(schedule.next_occurrence)],
    ['Description', schedule.description || DASH],
    ['Notes', schedule.notes || DASH],
    ['Created', formatDate(schedule.created_at?.slice(0, 10)) || DASH],
    ['Updated', formatDate(schedule.updated_at?.slice(0, 10)) || DASH],
  ];
}

/**
 * Render the blocked warning.
 *
 * @param {object} schedule - The schedule.
 * @returns {React.ReactElement|null} The warning, or `null` when not blocked.
 */
function renderBlocked(schedule) {
  const blocked = blockedLabel(schedule.blocked_reason);

  return blocked ? <div className="alert alert-warning">{`Blocked: ${blocked}`}</div> : null;
}

/**
 * Render the confirmation, open while an action awaits it.
 *
 * @param {{confirm: (string|null), pending: boolean}} state - Page state.
 * @param {object} handlers - `onConfirm` / `onCancelConfirm`.
 * @returns {React.ReactElement} The modal.
 */
function renderConfirm({ confirm, pending }, handlers) {
  const confirmation = CONFIRMATIONS.get(confirm);

  return (
    <ConfirmModal
      show={Boolean(confirmation)}
      title={confirmation?.title ?? ''}
      confirmLabel={confirmation?.label}
      pending={pending}
      onConfirm={handlers.onConfirm}
      onCancel={handlers.onCancelConfirm}
    >
      {confirmation?.text}
    </ConfirmModal>
  );
}

/**
 * Render the schedule, its actions and history once loaded, a loading notice otherwise.
 *
 * @param {object} state - Page state.
 * @param {object} handlers - Event handlers.
 * @returns {React.ReactElement|null} The body.
 */
function renderBody(state, handlers) {
  if (!state.data) {
    return state.error ? null : <p className="text-muted">Loading…</p>;
  }

  const { schedule } = state.data;

  return (
    <>
      <h1 className="text-break">{scheduleTitle(schedule)}</h1>
      {renderBlocked(schedule)}
      <ScheduleActions
        schedule={schedule}
        context={state.context}
        canWrite={state.canWrite}
        canDelete={state.canDelete}
        pending={state.pending}
        handlers={handlers}
      />
      <dl className="row">
        {fieldRows(schedule).map(([label, text]) => (
          <div className="col-md-6 d-flex gap-2" key={label}>
            <dt>{label}</dt>
            <dd className="text-break" style={{ whiteSpace: 'pre-wrap' }}>{text}</dd>
          </div>
        ))}
      </dl>
      {ScheduleHistoryHelper.render(state, handlers)}
    </>
  );
}

/**
 * Rendering helper of the schedule detail page.
 */
const BankTransferScheduleDetailHelper = {
  /**
   * Render the detail page: the action and load error alerts, the fields, actions, history and
   * confirmation.
   *
   * @param {{context: object, page: number, data: (object|null), error: (object|null),
   *   actionError: (object|null), pending: boolean, confirm: (string|null), canWrite: boolean,
   *   canDelete: boolean}} state - Page state.
   * @param {object} handlers - Event handlers.
   * @returns {React.ReactElement} The rendered page.
   */
  render(state, handlers) {
    return (
      <div className="container mt-4">
        <BankErrorAlert
          error={state.actionError}
          onRetry={handlers.onRetryAction}
          onDismiss={handlers.onDismissAction}
        />
        <BankErrorAlert error={state.error} onRetry={handlers.onRetry} onDismiss={handlers.onDismiss} />
        {renderBody(state, handlers)}
        {renderConfirm(state, handlers)}
      </div>
    );
  },
};

export default BankTransferScheduleDetailHelper;
