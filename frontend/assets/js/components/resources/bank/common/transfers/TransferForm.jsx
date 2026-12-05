import Button from 'react-bootstrap/cjs/Button.js';
import BankErrorAlert from '../BankErrorAlert.jsx';
import { localToday } from '../dates.js';
import { readField } from '../form/AccountFormInput.jsx';
import { findDestination } from './controllers/transferDestinations.js';
import useTransferForm, { alertError, submitDisabled } from './hooks/useTransferForm.js';
import { isEmpty } from './hooks/useTransferDestinations.js';

/** Hint shown when the chosen destination is a debt. */
export const DEBT_HINT = 'A transfer does not pay a scheduled occurrence — use Pay for that.';

/**
 * The inline error of a field, or nothing.
 *
 * @param {{error: (string|undefined)}} props - The error.
 * @returns {React.ReactElement|null} The message, or `null`.
 */
function FieldError({ error }) {
  return error ? <div className="invalid-feedback">{error}</div> : null;
}

/**
 * The destination select, its options grouped by account type; disabled while loading.
 *
 * @param {{state: object, destinations: object, onChange: Function}} props - The form state,
 *   the destinations state and the change handler.
 * @returns {React.ReactElement} The field.
 */
function DestinationSelect({ state, destinations, onChange }) {
  const error = readField(state.errors, 'destination_account_id');

  return (
    <div>
      <label className="form-label small mb-0" htmlFor="transfer-destination_account_id">Destination</label>
      <select
        id="transfer-destination_account_id"
        name="destination_account_id"
        className={`form-select form-select-sm${error ? ' is-invalid' : ''}`}
        value={state.values.destination_account_id}
        onChange={onChange}
        disabled={destinations.loading}
      >
        <option value="">Choose an account</option>
        {(destinations.groups ?? []).map((group) => (
          <optgroup key={group.type} label={group.label}>
            {group.accounts.map((account) => <option key={account.id} value={account.id}>{account.name}</option>)}
          </optgroup>
        ))}
      </select>
      <FieldError error={error} />
    </div>
  );
}

/**
 * One labelled input of the transfer form, with its inline error.
 *
 * @param {{name: string, label: string, type: string, extra: object, state: object,
 *   onChange: Function}} props - The field name, label, input type, extra input attributes,
 *   the form state and the change handler.
 * @returns {React.ReactElement} The field.
 */
function TransferField({
  name, label, type = 'text', extra = {}, state, onChange,
}) {
  const error = readField(state.errors, name);
  const id = `transfer-${name}`;

  return (
    <div>
      <label className="form-label small mb-0" htmlFor={id}>{label}</label>
      <input
        id={id}
        name={name}
        type={type}
        className={`form-control form-control-sm${error ? ' is-invalid' : ''}`}
        value={readField(state.values, name) ?? ''}
        onChange={onChange}
        {...extra}
      />
      <FieldError error={error} />
    </div>
  );
}

/**
 * The inputs of the transfer form.
 *
 * @param {{state: object, destinations: object, account: object, onChange: Function}} props -
 *   The form state, the destinations state, the source account and the change handler.
 * @returns {React.ReactElement} The fields.
 */
function TransferFields({
  state, destinations, account, onChange,
}) {
  const chosen = findDestination(destinations.groups, state.values.destination_account_id);
  const shared = { state, onChange };

  return (
    <>
      <DestinationSelect {...shared} destinations={destinations} />
      <TransferField {...shared} name="amount" label={`Amount (${account.currency})`} extra={{ inputMode: 'decimal' }} />
      <TransferField {...shared} name="date" label="Date" type="date" extra={{ max: localToday() }} />
      <TransferField
        {...shared}
        name="description"
        label="Description (optional)"
        extra={{ placeholder: `Transfer to ${chosen?.name ?? 'destination'} / Transfer from ${account.name}` }}
      />
      <TransferField {...shared} name="notes" label="Notes (optional)" />
    </>
  );
}

/**
 * Render the notes under the fields: the debt hint and the empty destination list.
 *
 * @param {object} state - The form state.
 * @param {object} destinations - The destinations state.
 * @param {object} account - The source account.
 * @returns {React.ReactElement} The notes.
 */
function renderHints(state, destinations, account) {
  const chosen = findDestination(destinations.groups, state.values.destination_account_id);

  return (
    <>
      {chosen?.type === 'debt' && <div className="small text-muted w-100">{DEBT_HINT}</div>}
      {isEmpty(destinations) && (
        <div className="small text-muted w-100" role="status">{`No other active account in ${account.currency}.`}</div>
      )}
    </>
  );
}

/**
 * Render the open form, or nothing while closed.
 *
 * @param {object} state - The form state.
 * @param {object} destinations - The destinations state.
 * @param {object} handlers - The form handlers.
 * @param {object} account - The source account.
 * @returns {React.ReactElement|null} The form, or `null`.
 */
function renderOpenForm(state, destinations, handlers, account) {
  if (!state.open) {
    return null;
  }

  const error = alertError(state, destinations);

  return (
    <form className="d-flex flex-wrap align-items-end gap-2 mb-3" aria-label="Transfer" onSubmit={handlers.onTransferSubmit} noValidate>
      <div className="w-100">
        <BankErrorAlert
          error={error}
          onRetry={error?.retry ? handlers.onTransferRetry : undefined}
          onDismiss={handlers.onTransferDismiss}
        />
      </div>
      <TransferFields state={state} destinations={destinations} account={account} onChange={handlers.onTransferChange} />
      <button type="submit" className="btn btn-sm btn-primary" disabled={submitDisabled(state, destinations)}>Submit</button>
      <Button size="sm" variant="outline-secondary" onClick={handlers.onTransferCancel}>Cancel</Button>
      {renderHints(state, destinations, account)}
    </form>
  );
}

/**
 * Render the Transfer row and, once opened, the form. Exported so specs can render any state.
 *
 * @param {object} state - The form state (see `initialTransferForm`).
 * @param {object} destinations - The destinations state (`groups`, `loading`, `error`).
 * @param {object} handlers - The form handlers (see `buildTransferHandlers`).
 * @param {object} account - The source account.
 * @returns {React.ReactElement} The section.
 */
export function renderTransferForm(state, destinations, handlers, account) {
  return (
    <>
      <div className="d-flex flex-wrap align-items-start gap-2 mb-2">
        <Button size="sm" variant="outline-primary" aria-expanded={state.open} onClick={handlers.onTransferToggle}>
          Transfer
        </Button>
      </div>
      {renderOpenForm(state, destinations, handlers, account)}
    </>
  );
}

/**
 * The **Transfer** button of an account and its inline form: moves money from this account to
 * another account of the same owner and currency.
 *
 * @param {object} props - Component props.
 * @param {object} props.context - The owner context.
 * @param {object} props.account - The source account.
 * @param {Function} props.reload - Reloads the account and the current ledger page.
 * @returns {React.ReactElement} The section.
 */
export default function TransferForm({ context, account, reload }) {
  const { state, destinations, handlers } = useTransferForm({ context, account, reload });

  return renderTransferForm(state, destinations, handlers, account);
}
