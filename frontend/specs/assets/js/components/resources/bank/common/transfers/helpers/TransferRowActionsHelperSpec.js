import TransferRowActionsHelper from '../../../../../../../../../assets/js/components/resources/bank/common/transfers/helpers/TransferRowActionsHelper.jsx';
import linkedRow from '../../../../../../../../support/linkedRow.js';

const ROW = { id: 3, payment_generated: false, transfer: null };
const WRITER = { canWrite: true, busy: false };

describe('TransferRowActionsHelper', () => {
  let handlers;

  beforeEach(() => {
    handlers = jasmine.createSpyObj('handlers', ['onLinkTransfer', 'onUnlinkTransfer']);
  });

  describe('.renderLink', () => {
    it('opens the picker on the row', () => {
      const button = TransferRowActionsHelper.renderLink(ROW, WRITER, handlers);

      button.props.onClick();

      expect(button.props.children).toBe('Link as transfer');
      expect(handlers.onLinkTransfer).toHaveBeenCalledWith(ROW);
    });

    it('is disabled while busy', () => {
      expect(TransferRowActionsHelper.renderLink(ROW, { ...WRITER, busy: true }, handlers).props.disabled).toBeTrue();
    });

    [
      ['a reader', ROW, { canWrite: false }],
      ['a linked row', linkedRow(), {}],
      ['a bill payment', { ...ROW, payment_generated: true }, {}],
      ['a row of an account that cannot be linked (credit card)', ROW, { noLink: true }],
    ].forEach(([label, row, state]) => {
      it(`is hidden for ${label}`, () => {
        expect(TransferRowActionsHelper.renderLink(row, { ...WRITER, ...state }, handlers)).toBeNull();
      });
    });
  });

  describe('.renderUnlink', () => {
    it('asks to unlink the row', () => {
      const row = linkedRow();
      const button = TransferRowActionsHelper.renderUnlink(row, WRITER, handlers);

      button.props.onClick();

      expect(button.props.children).toBe('Unlink transfer');
      expect(handlers.onUnlinkTransfer).toHaveBeenCalledWith(row);
    });

    it('is disabled while busy', () => {
      expect(TransferRowActionsHelper.renderUnlink(linkedRow(), { ...WRITER, busy: true }, handlers).props.disabled)
        .toBeTrue();
    });

    [
      ['a reader', linkedRow(), { canWrite: false }],
      ['an unlinked row', ROW, {}],
      ['a bill payment pair', linkedRow({}, { payment_generated: true }), {}],
    ].forEach(([label, row, state]) => {
      it(`is hidden for ${label}`, () => {
        expect(TransferRowActionsHelper.renderUnlink(row, { ...WRITER, ...state }, handlers)).toBeNull();
      });
    });
  });
});
