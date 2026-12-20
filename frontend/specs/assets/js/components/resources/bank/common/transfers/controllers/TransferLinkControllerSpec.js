import TransferLinkController, {
  GONE_MESSAGE, initialLinkPicker,
} from '../../../../../../../../../assets/js/components/resources/bank/common/transfers/controllers/TransferLinkController.js';
import ApiError from '../../../../../../../../../assets/js/client/api/ApiError.js';
import sessionExpiredError from '../../../../../../../../support/sessionExpiredError.js';
import linkedRow from '../../../../../../../../support/linkedRow.js';

const CONTEXT = { kind: 'organization', orgId: 5 };
const ACCOUNT = { id: 3, currency: 'BRL' };
const ROW = { id: 7, amount: '-100.00', payment_generated: false, transfer: null };
const TARGET = { id: 4, name: 'Savings', currency: 'BRL' };
const CANDIDATE = { id: 8, amount: '100.00', payment_generated: false, transfer: null };
const LEDGER = { transactions: [CANDIDATE], pagination: { page: 1, total_pages: 1 } };

describe('TransferLinkController', () => {
  let client;
  let update;
  let onLinked;
  let controller;

  beforeEach(() => {
    client = {
      listTransactions: jasmine.createSpy('listTransactions').and.resolveTo(LEDGER),
      linkTransfer: jasmine.createSpy('linkTransfer').and.resolveTo({ transfer: { id: 1 } }),
    };
    update = jasmine.createSpy('update');
    onLinked = jasmine.createSpy('onLinked');
    controller = new TransferLinkController({
      context: CONTEXT, account: ACCOUNT, row: ROW, update, onLinked, client,
    });
  });

  function lastPatch() {
    return update.calls.mostRecent().args[0];
  }

  function patches() {
    return update.calls.allArgs().map(([patch]) => patch);
  }

  function versionBumped() {
    const bump = patches().find((patch) => typeof patch === 'function');

    return bump ? bump({ ledgerVersion: 2 }) : null;
  }

  it('starts on the account step', () => {
    expect(initialLinkPicker()).toEqual({
      step: 'account', target: null, page: 1, ledger: null, ledgerVersion: 0, pending: false, error: null,
    });
  });

  it('defaults to the BankClient', () => {
    expect(new TransferLinkController({ update }).client).toBeDefined();
  });

  it('goes to the row step on the first page of the chosen account', () => {
    controller.chooseAccount(TARGET);

    expect(lastPatch()).toEqual({
      step: 'row', target: TARGET, page: 1, ledger: null, error: null,
    });
  });

  it('goes back to the account step', () => {
    controller.back();

    expect(lastPatch()).toEqual({
      step: 'account', target: null, page: 1, ledger: null, error: null,
    });
  });

  it('changes the page', () => {
    controller.goToPage(3);

    expect(lastPatch()).toEqual({ page: 3, ledger: null });
  });

  it('reloads the ledger by bumping its version', () => {
    controller.reloadLedger();

    expect(versionBumped()).toEqual({ ledgerVersion: 3 });
  });

  describe('#loadLedger', () => {
    it('loads the chosen account page', async () => {
      await controller.loadLedger(TARGET, 2);

      expect(client.listTransactions).toHaveBeenCalledWith(CONTEXT, 4, 2);
      expect(lastPatch()).toEqual({ ledger: LEDGER });
    });

    it('drops a late answer', async () => {
      await controller.loadLedger(TARGET, 1, () => false);

      expect(update).not.toHaveBeenCalled();
    });

    it('returns to the account step when the account is gone', async () => {
      client.listTransactions.and.rejectWith(new ApiError(404, 'Not found'));

      await controller.loadLedger(TARGET, 1);

      expect(lastPatch()).toEqual(jasmine.objectContaining({
        step: 'account', target: null, error: jasmine.objectContaining({ kind: 'conflict', message: GONE_MESSAGE }),
      }));
    });

    it('shows a transient failure with a retry reloading the page', async () => {
      client.listTransactions.and.rejectWith(new ApiError(503, 'down'));

      await controller.loadLedger(TARGET, 1);
      lastPatch().error.retry();

      expect(patches()[0].error.kind).toBe('transient');
      expect(versionBumped()).toEqual({ ledgerVersion: 3 });
    });
  });

  describe('#link', () => {
    it('links the picked row and reports it', async () => {
      await controller.link(CANDIDATE);

      expect(client.linkTransfer).toHaveBeenCalledWith(CONTEXT, 3, 7, 8);
      expect(patches()).toEqual([{ pending: true, error: null }, { pending: false }]);
      expect(onLinked).toHaveBeenCalled();
    });

    it('does not report an unrecovered session', async () => {
      client.linkTransfer.and.resolveTo(undefined);

      await controller.link(CANDIDATE);

      expect(onLinked).not.toHaveBeenCalled();
      expect(lastPatch()).toEqual({ pending: false });
    });

    [
      ['a bill payment', { payment_generated: true }],
      ['a linked row', linkedRow({}, { amount: '100.00' })],
      ['a wrong amount', { amount: '99.99' }],
    ].forEach(([label, attrs]) => {
      it(`ignores ${label}`, async () => {
        await controller.link({ ...CANDIDATE, ...attrs });

        expect(client.linkTransfer).not.toHaveBeenCalled();
        expect(update).not.toHaveBeenCalled();
      });
    });

    it('only resets pending on a session expiry', async () => {
      client.linkTransfer.and.rejectWith(sessionExpiredError());

      await controller.link(CANDIDATE);

      expect(patches()).toEqual([{ pending: true, error: null }, { pending: false }]);
      expect(onLinked).not.toHaveBeenCalled();
    });

    it('shows a transient failure with a retry linking again', async () => {
      client.linkTransfer.and.rejectWith(new ApiError(502, 'Bad Gateway'));

      await controller.link(CANDIDATE);
      const { error } = lastPatch();

      expect(error.kind).toBe('transient');

      client.linkTransfer.and.resolveTo({ transfer: { id: 1 } });
      await error.retry();

      expect(client.linkTransfer).toHaveBeenCalledTimes(2);
      expect(onLinked).toHaveBeenCalled();
    });

    it('shows the link message of a conflict and reloads the page', async () => {
      client.linkTransfer.and.rejectWith(new ApiError(409, 'not linkable', 'TRANSACTION_NOT_LINKABLE', undefined, {
        reason: 'already_linked', side: 'counterpart',
      }));

      await controller.link(CANDIDATE);

      expect(patches()).toContain(jasmine.objectContaining({
        error: jasmine.objectContaining({
          kind: 'conflict', message: 'The chosen transaction is already linked to a transfer.',
        }),
      }));
      expect(versionBumped()).toEqual({ ledgerVersion: 3 });
    });

    it('shows the link message of a 422 and reloads the page', async () => {
      client.linkTransfer.and.rejectWith(new ApiError(422, 'mismatch', 'TRANSFER_AMOUNT_MISMATCH'));

      await controller.link(CANDIDATE);

      expect(patches()).toContain(jasmine.objectContaining({
        error: jasmine.objectContaining({ kind: 'validation', code: 'TRANSFER_AMOUNT_MISMATCH' }),
      }));
      expect(versionBumped()).toEqual({ ledgerVersion: 3 });
    });

    it('shows a 404 as a gone conflict and reloads the page', async () => {
      client.linkTransfer.and.rejectWith(new ApiError(404, 'Not found'));

      await controller.link(CANDIDATE);

      expect(patches()).toContain(jasmine.objectContaining({
        error: jasmine.objectContaining({ kind: 'conflict', message: GONE_MESSAGE }),
      }));
      expect(versionBumped()).toEqual({ ledgerVersion: 3 });
    });
  });
});
