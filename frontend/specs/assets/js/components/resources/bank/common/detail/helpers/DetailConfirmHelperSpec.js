import DetailConfirmHelper, {
  SENT_WARNING,
} from '../../../../../../../../../assets/js/components/resources/bank/common/detail/helpers/DetailConfirmHelper.jsx';
import ConfirmModal from '../../../../../../../../../assets/js/components/resources/bank/common/ConfirmModal.jsx';
import linkedRow from '../../../../../../../../support/linkedRow.js';

const HANDLERS = { onConfirm: () => undefined, onCancelConfirm: () => undefined };
const STATE = { actionPending: null, form: { pending: false } };

describe('DetailConfirmHelper', () => {
  function props(confirmation, state = STATE) {
    const element = DetailConfirmHelper.render(confirmation, state, HANDLERS);

    expect(element.type).toBe(ConfirmModal);

    return element.props;
  }

  it('wires the page handlers', () => {
    const { onConfirm, onCancel } = props({ kind: 'account' });

    expect(onConfirm).toBe(HANDLERS.onConfirm);
    expect(onCancel).toBe(HANDLERS.onCancelConfirm);
  });

  it('exposes the sent warning', () => {
    expect(SENT_WARNING).toContain('already sent to the accountant');
  });

  describe('unlinkTransfer', () => {
    const confirmation = { kind: 'unlinkTransfer', transaction: linkedRow(), accountName: 'Checking' };

    it('asks to unlink, naming both accounts', () => {
      const { title, confirmLabel, children } = props(confirmation);

      expect(title).toBe('Unlink transfer');
      expect(confirmLabel).toBe('Unlink');
      expect(children).toBe(
        'Unlink the transfer “Rainy day”? Both rows stay as independent transactions in Checking and Savings.',
      );
    });

    it('is pending while the unlink runs', () => {
      expect(props(confirmation, { ...STATE, actionPending: 'unlink' }).pending).toBeTrue();
      expect(props(confirmation, { ...STATE, actionPending: 'delete' }).pending).toBeFalse();
    });
  });

  it('is not pending on a delete while an unlink runs', () => {
    expect(props({ kind: 'transaction', transaction: { id: 1, description: 'x' } }, { ...STATE, actionPending: 'unlink' }).pending)
      .toBeFalse();
  });
});
