import Button from 'react-bootstrap/cjs/Button.js';
import { canLinkRow, canUnlinkRow } from '../controllers/linkCandidates.js';

/**
 * Rendering helper of a ledger row's transfer actions.
 */
const TransferRowActionsHelper = {
  /**
   * Render a row's **Link as transfer** button, offered to a writer on an unlinked row that is
   * not a bill payment (the ledger hides it on an archived account), unless the table's account
   * cannot be linked (`noLink`, e.g. a credit card).
   *
   * @param {object} transaction - The ledger row.
   * @param {{canWrite: boolean, busy: boolean, noLink: boolean}} state - Table state.
   * @param {{onLinkTransfer: Function}} handlers - Row handlers.
   * @returns {React.ReactElement|null} The button, or `null`.
   */
  renderLink(transaction, { canWrite, busy, noLink }, handlers) {
    if (!canWrite || noLink || !canLinkRow(transaction)) {
      return null;
    }

    return (
      <Button size="sm" variant="link" onClick={() => handlers.onLinkTransfer(transaction)} disabled={busy}>
        Link as transfer
      </Button>
    );
  },

  /**
   * Render a row's **Unlink transfer** button, offered to a writer on a linked row that is not a
   * bill payment — also on an archived account (unlinking is allowed there).
   *
   * @param {object} transaction - The ledger row.
   * @param {{canWrite: boolean, busy: boolean}} state - Table state.
   * @param {{onUnlinkTransfer: Function}} handlers - Row handlers.
   * @returns {React.ReactElement|null} The button, or `null`.
   */
  renderUnlink(transaction, { canWrite, busy }, handlers) {
    if (!canWrite || !canUnlinkRow(transaction)) {
      return null;
    }

    return (
      <Button size="sm" variant="link" onClick={() => handlers.onUnlinkTransfer(transaction)} disabled={busy}>
        Unlink transfer
      </Button>
    );
  },
};

export default TransferRowActionsHelper;
