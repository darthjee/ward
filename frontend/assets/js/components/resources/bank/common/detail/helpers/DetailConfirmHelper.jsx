import ConfirmModal from '../../ConfirmModal.jsx';
import { counterpartOf, isLinked } from '../../transfers/controllers/transferRow.js';

/** Warning shown before changing or deleting a charge already sent to the accountant. */
export const SENT_WARNING = 'This charge was already sent to the accountant; the copy they '
  + 'hold will not change.';

/**
 * Name what a transaction delete removes: the row, or both sides of its transfer.
 *
 * @param {object} transaction - The transaction to delete.
 * @param {string} accountName - The page's account name.
 * @returns {string} The question and its consequence.
 */
function deleteQuestion(transaction, accountName) {
  if (!isLinked(transaction)) {
    return `Delete the transaction “${transaction.description}”? This cannot be undone.`;
  }

  return `Delete the transfer “${transaction.description}”? This deletes both sides of the transfer `
    + `(${accountName} and ${counterpartOf(transaction).account_name}). This cannot be undone.`;
}

/**
 * Build the delete-transaction body, warning when the charge was already sent.
 *
 * @param {object} transaction - The transaction to delete.
 * @param {string} accountName - The page's account name (named on a transfer).
 * @returns {string} The body.
 */
function transactionBody(transaction, accountName) {
  const body = deleteQuestion(transaction, accountName);

  return transaction.sent_to_accountant_at ? `${body} ${SENT_WARNING}` : body;
}

/**
 * Build the unlink body, naming both accounts.
 *
 * @param {{transaction: object, accountName: string}} confirmation - The open confirmation.
 * @returns {string} The body.
 */
function unlinkBody({ transaction, accountName }) {
  return `Unlink the transfer “${transaction.description}”? Both rows stay as independent `
    + `transactions in ${accountName} and ${counterpartOf(transaction)?.account_name}.`;
}

/**
 * Whether the page's action of a pending key is in flight.
 *
 * @param {string} key - The pending key.
 * @returns {Function} `(state) => boolean`.
 */
function actionPending(key) {
  return (state) => state.actionPending === key;
}

/** Title, body, confirm label and pending check per confirmation kind. */
const CONFIRM_KINDS = new Map([
  ['account', {
    title: 'Delete account',
    body: () => 'Delete this account? This cannot be undone.',
    confirmLabel: 'Delete',
    pending: actionPending('delete'),
  }],
  ['transaction', {
    title: 'Delete transaction',
    body: (confirmation) => transactionBody(confirmation.transaction, confirmation.accountName),
    confirmLabel: 'Delete',
    pending: actionPending('delete'),
  }],
  ['sentEdit', {
    title: 'Save sent charge',
    body: () => `${SENT_WARNING} Save the change anyway?`,
    confirmLabel: 'Save',
    pending: (state) => Boolean(state.form.pending),
  }],
  ['unlinkTransfer', {
    title: 'Unlink transfer',
    body: unlinkBody,
    confirmLabel: 'Unlink',
    pending: actionPending('unlink'),
  }],
]);

/**
 * Rendering helper of the account detail page's confirmation.
 */
const DetailConfirmHelper = {
  /**
   * Render the confirmation for the open kind (delete account, delete transaction, save a sent
   * charge, unlink a transfer); closed without a confirmation.
   *
   * @param {object|null} confirmation - The open confirmation (`{ kind, transaction, accountName }`).
   * @param {object} state - Page state (`actionPending`, `form`).
   * @param {object} handlers - `onConfirm` / `onCancelConfirm`.
   * @returns {React.ReactElement} The modal.
   */
  render(confirmation, state, handlers) {
    const kind = CONFIRM_KINDS.get(confirmation?.kind) ?? CONFIRM_KINDS.get('account');

    return (
      <ConfirmModal
        show={Boolean(confirmation)}
        title={kind.title}
        confirmLabel={kind.confirmLabel}
        pending={kind.pending(state)}
        onConfirm={handlers.onConfirm}
        onCancel={handlers.onCancelConfirm}
      >
        {confirmation ? kind.body(confirmation) : null}
      </ConfirmModal>
    );
  },
};

export default DetailConfirmHelper;
