import Modal from 'react-bootstrap/cjs/Modal.js';
import Button from 'react-bootstrap/cjs/Button.js';
import Table from 'react-bootstrap/cjs/Table.js';
import BankErrorAlert from '../../BankErrorAlert.jsx';
import BankPagination from '../../BankPagination.jsx';
import { formatMoney } from '../../amounts.js';
import { formatDate } from '../../dates.js';
import { linkDisabledLabel, linkDisabledReason } from '../controllers/linkCandidates.js';
import { isEmpty } from '../hooks/useTransferDestinations.js';
import { pickerError } from '../hooks/useLinkTransferPicker.js';

/** Empty-state text of a counterpart account without transactions. */
export const EMPTY_LEDGER_TEXT = 'No transactions in this account.';

/**
 * The empty-state text of the account step.
 *
 * @param {object} account - The row's account.
 * @returns {string} The text.
 */
export function emptyAccountsText(account) {
  return `No other active account in ${account.currency}.`;
}

/**
 * Render one eligible account as a choice.
 *
 * @param {object} target - The account.
 * @param {object} state - Helper state.
 * @param {object} handlers - Picker handlers.
 * @returns {React.ReactElement} The choice.
 */
function renderAccountChoice(target, state, handlers) {
  return (
    <button
      key={target.id}
      type="button"
      className="list-group-item list-group-item-action"
      onClick={() => handlers.onChooseAccount(target)}
      disabled={state.pending}
    >
      {target.name}
    </button>
  );
}

/**
 * Render the account step: the eligible accounts grouped by type, an empty state, or a loading
 * notice.
 *
 * @param {object} state - Helper state.
 * @param {object} handlers - Picker handlers.
 * @returns {React.ReactElement|null} The step.
 */
function renderAccountStep(state, handlers) {
  const { accounts } = state;

  if (accounts.groups === null) {
    return accounts.error ? null : <p className="text-muted">Loading…</p>;
  }

  if (isEmpty(accounts)) {
    return <p className="text-muted" role="status">{emptyAccountsText(state.account)}</p>;
  }

  return (
    <>
      <p>Choose the account of the other side.</p>
      {accounts.groups.map((group) => (
        <section key={group.type} aria-label={group.label} className="mb-2">
          <h3 className="h6">{group.label}</h3>
          <div className="list-group">
            {group.accounts.map((target) => renderAccountChoice(target, state, handlers))}
          </div>
        </section>
      ))}
    </>
  );
}

/**
 * Render a candidate row's action: **Link**, or the reason it cannot be picked.
 *
 * @param {object} candidate - The candidate ledger row.
 * @param {object} state - Helper state.
 * @param {object} handlers - Picker handlers.
 * @returns {React.ReactElement} The action cell.
 */
function renderPick(candidate, state, handlers) {
  const reason = linkDisabledLabel(linkDisabledReason(candidate, state.row));

  return (
    <td className="text-end text-nowrap">
      {reason && <span className="small text-muted me-2">{reason}</span>}
      <Button
        size="sm"
        variant="outline-primary"
        onClick={() => handlers.onPick(candidate)}
        disabled={Boolean(reason) || state.pending}
      >
        Link
      </Button>
    </td>
  );
}

/**
 * Render the ledger table of the chosen account, an empty state, or a loading notice.
 *
 * @param {object} state - Helper state.
 * @param {object} handlers - Picker handlers.
 * @returns {React.ReactElement|null} The ledger.
 */
function renderLedger(state, handlers) {
  if (!state.ledger) {
    return state.error ? null : <p className="text-muted">Loading…</p>;
  }

  if (state.ledger.transactions.length === 0) {
    return <p className="text-muted">{EMPTY_LEDGER_TEXT}</p>;
  }

  return (
    <Table size="sm" responsive aria-label="Counterpart transactions">
      <tbody>
        {state.ledger.transactions.map((candidate) => (
          <tr key={candidate.id}>
            <td className="text-nowrap">{formatDate(candidate.date)}</td>
            <td>{candidate.description}</td>
            <td className="text-end text-nowrap">{formatMoney(candidate.amount, state.target.currency)}</td>
            {renderPick(candidate, state, handlers)}
          </tr>
        ))}
      </tbody>
    </Table>
  );
}

/**
 * Render the row step: the chosen account's ledger page and its pagination.
 *
 * @param {object} state - Helper state.
 * @param {object} handlers - Picker handlers.
 * @returns {React.ReactElement} The step.
 */
function renderRowStep(state, handlers) {
  return (
    <>
      <p>{`Pick the other side in ${state.target.name}.`}</p>
      {renderLedger(state, handlers)}
      <BankPagination
        page={state.page}
        totalPages={state.ledger?.pagination.total_pages}
        hrefFor={() => state.selfHref}
        onNavigate={handlers.onNavigate}
      />
    </>
  );
}

/**
 * Render **Back**, only on the row step.
 *
 * @param {object} state - Helper state.
 * @param {object} handlers - Picker handlers.
 * @returns {React.ReactElement|null} The button, or `null` on the account step.
 */
function renderBack(state, handlers) {
  if (state.step !== 'row') {
    return null;
  }

  return <Button variant="outline-secondary" onClick={handlers.onBack} disabled={state.pending}>Back</Button>;
}

/**
 * Rendering helper of the **Link as transfer** picker.
 */
const LinkTransferModalHelper = {
  /**
   * Render the body of the picker: the linked row, the alert and the current step.
   *
   * @param {{step: string, target: (object|null), page: number, ledger: (object|null),
   *   pending: boolean, error: (object|null), accounts: object, account: object, row: object,
   *   selfHref: string}} state - Helper state.
   * @param {object} handlers - Picker handlers (see `buildLinkPickerHandlers`).
   * @returns {React.ReactElement} The body.
   */
  renderBody(state, handlers) {
    const error = pickerError(state, state.accounts);
    const { row, account } = state;

    return (
      <>
        <p className="small text-muted">
          {`Linking “${row.description}” (${formatMoney(row.amount, account.currency)}, ${formatDate(row.date)}) with the opposite transaction of another account.`}
        </p>
        <BankErrorAlert error={error} onRetry={error?.retry ? handlers.onRetry : undefined} onDismiss={handlers.onDismiss} />
        {state.step === 'row' ? renderRowStep(state, handlers) : renderAccountStep(state, handlers)}
      </>
    );
  },

  /**
   * Render the picker modal: its body, and **Back** (on the row step) and **Cancel**, disabled
   * while the link is in flight.
   *
   * @param {object} state - Helper state (see {@link LinkTransferModalHelper.renderBody}).
   * @param {object} handlers - Picker handlers (see `buildLinkPickerHandlers`).
   * @returns {React.ReactElement} The modal.
   */
  render(state, handlers) {
    return (
      <Modal show onHide={handlers.onClose} size="lg">
        <Modal.Header closeButton>
          <Modal.Title>Link as transfer</Modal.Title>
        </Modal.Header>
        <Modal.Body>{LinkTransferModalHelper.renderBody(state, handlers)}</Modal.Body>
        <Modal.Footer>
          {renderBack(state, handlers)}
          <Button variant="secondary" onClick={handlers.onClose} disabled={state.pending}>Cancel</Button>
        </Modal.Footer>
      </Modal>
    );
  },
};

export default LinkTransferModalHelper;
