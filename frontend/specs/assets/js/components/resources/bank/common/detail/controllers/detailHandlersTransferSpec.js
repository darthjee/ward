import { buildDetailHandlers } from '../../../../../../../../../assets/js/components/resources/bank/common/detail/controllers/detailHandlers.js';
import { emptyLedgerValues } from '../../../../../../../../../assets/js/components/resources/bank/common/detail/controllers/ledgerFormFields.js';
import linkedRow from '../../../../../../../../support/linkedRow.js';

const CLEAN = emptyLedgerValues('2026-05-10');
const ROW = { id: 3, description: 'Coffee', transfer: null };

describe('buildDetailHandlers transfer actions', () => {
  let deps;

  function build(overrides = {}) {
    return buildDetailHandlers({ ...deps, ...overrides });
  }

  beforeEach(() => {
    deps = {
      form: { editing: null, values: CLEAN, baseline: CLEAN },
      actions: jasmine.createSpyObj('actions', ['changeValue', 'toggleNotes', 'reset', 'startEdit', 'startNew']),
      ledgerController: jasmine.createSpyObj('ledgerController', ['submit']),
      detailController: jasmine.createSpyObj('detailController', ['deleteAccount', 'unlinkTransfer']),
      currency: 'BRL',
      accountName: 'Checking',
      page: 2,
      confirmation: null,
      setConfirmation: jasmine.createSpy('setConfirmation'),
      setLinkRow: jasmine.createSpy('setLinkRow'),
      error: null,
      setError: jasmine.createSpy('setError'),
      reload: jasmine.createSpy('reload'),
    };
  });

  it('opens the link picker on the row', () => {
    build().onLinkTransfer(ROW);

    expect(deps.setLinkRow).toHaveBeenCalledWith(ROW);
  });

  it('closes the link picker', () => {
    build().onCloseLink();

    expect(deps.setLinkRow).toHaveBeenCalledWith(null);
    expect(deps.reload).not.toHaveBeenCalled();
  });

  it('closes the link picker and reloads once linked', () => {
    build().onLinked();

    expect(deps.setLinkRow).toHaveBeenCalledWith(null);
    expect(deps.reload).toHaveBeenCalled();
  });

  it('asks before unlinking, naming the account', () => {
    const row = linkedRow();

    build().onUnlinkTransfer(row);

    expect(deps.setConfirmation).toHaveBeenCalledWith({ kind: 'unlinkTransfer', transaction: row, accountName: 'Checking' });
    expect(deps.detailController.unlinkTransfer).not.toHaveBeenCalled();
  });

  it('unlinks the confirmed row', () => {
    const row = linkedRow();

    build({ confirmation: { kind: 'unlinkTransfer', transaction: row } }).onConfirm();

    expect(deps.detailController.unlinkTransfer).toHaveBeenCalledWith(row);
    expect(deps.detailController.deleteAccount).not.toHaveBeenCalled();
  });
});
