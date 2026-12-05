import LinkTransferModalHelper from './helpers/LinkTransferModalHelper.jsx';
import useLinkTransferPicker from './hooks/useLinkTransferPicker.js';

/**
 * The open picker: owns the picker state (see `useLinkTransferPicker`).
 *
 * @param {{context: object, account: object, row: object, onClose: Function,
 *   onLinked: Function}} props - See {@link LinkTransferModal}.
 * @returns {React.ReactElement} The modal.
 */
export function LinkTransferPicker({
  context, account, row, onClose, onLinked,
}) {
  const { state, handlers } = useLinkTransferPicker({
    context, account, row, onClose, onLinked,
  });

  return LinkTransferModalHelper.render(state, handlers);
}

/**
 * The **Link as transfer** picker of a ledger row: choose another account of the same owner and
 * currency, then the opposite transaction on its ledger, and link both rows as a transfer.
 *
 * @description Renders nothing without a row; each opening mounts a fresh picker.
 * @param {object} props - Component props.
 * @param {object} props.context - The owner context.
 * @param {object} props.account - The account of the row being linked.
 * @param {object|null} props.row - The ledger row being linked (`null` while closed).
 * @param {Function} props.onClose - Closes the picker.
 * @param {Function} props.onLinked - Called once linked (closes and reloads the account detail).
 * @returns {React.ReactElement|null} The modal, or `null` while closed.
 */
export default function LinkTransferModal({
  context, account, row, onClose, onLinked,
}) {
  if (!row) {
    return null;
  }

  return (
    <LinkTransferPicker key={row.id} context={context} account={account} row={row} onClose={onClose} onLinked={onLinked} />
  );
}
