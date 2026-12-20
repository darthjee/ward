import BankAccountDetailController from '../../../../../../../../../assets/js/components/resources/bank/common/detail/controllers/BankAccountDetailController.js';
import ApiError from '../../../../../../../../../assets/js/client/api/ApiError.js';
import linkedRow from '../../../../../../../../support/linkedRow.js';
import sessionExpiredError from '../../../../../../../../support/sessionExpiredError.js';

describe('BankAccountDetailController#unlinkTransfer', () => {
  let deps;
  let controller;

  beforeEach(() => {
    deps = {
      context: { kind: 'personal' },
      accountId: '12',
      setPending: jasmine.createSpy('setPending'),
      setError: jasmine.createSpy('setError'),
      setConfirm: jasmine.createSpy('setConfirm'),
      reload: jasmine.createSpy('reload'),
      onNotFound: jasmine.createSpy('onNotFound'),
      client: jasmine.createSpyObj('client', ['unlinkTransfer']),
    };
    deps.client.unlinkTransfer.and.resolveTo({});
    controller = new BankAccountDetailController(deps);
  });

  it('unlinks the row, closes the confirmation and reloads', async () => {
    await controller.unlinkTransfer(linkedRow());

    expect(deps.client.unlinkTransfer).toHaveBeenCalledWith(deps.context, '12', 7);
    expect(deps.setPending.calls.allArgs()).toEqual([['unlink'], [null]]);
    expect(deps.setConfirm).toHaveBeenCalledWith(null);
    expect(deps.reload).toHaveBeenCalled();
  });

  it('does nothing more on a session expiry', async () => {
    deps.client.unlinkTransfer.and.rejectWith(sessionExpiredError());

    await controller.unlinkTransfer(linkedRow());

    expect(deps.setError.calls.allArgs()).toEqual([[null]]);
    expect(deps.reload).not.toHaveBeenCalled();
  });

  it('shows a transient failure with Retry', async () => {
    deps.client.unlinkTransfer.and.rejectWith(new ApiError(503, 'down'));

    await controller.unlinkTransfer(linkedRow());
    const shown = deps.setError.calls.mostRecent().args[0];

    expect(shown.kind).toBe('transient');

    deps.client.unlinkTransfer.and.resolveTo({});
    await shown.retry();

    expect(deps.client.unlinkTransfer).toHaveBeenCalledTimes(2);
    expect(deps.reload).toHaveBeenCalled();
  });

  [
    [new ApiError(409, 'not linked', 'TRANSACTION_NOT_LINKED'), 'This transaction is no longer linked to a transfer.'],
    [
      new ApiError(409, 'bill', 'TRANSACTION_NOT_LINKABLE', undefined, { reason: 'payment_generated', side: 'self' }),
      'This transaction is a bill payment; its link is managed by the bill.',
    ],
    [new ApiError(409, 'busy', 'CONCURRENT_UPDATE'), 'These transactions were changed meanwhile — please try again.'],
  ].forEach(([error, message]) => {
    it(`shows the unlink message of ${error.code} and reloads`, async () => {
      deps.client.unlinkTransfer.and.rejectWith(error);

      await controller.unlinkTransfer(linkedRow());

      expect(deps.setError).toHaveBeenCalledWith(jasmine.objectContaining({ kind: 'conflict', message }));
      expect(deps.reload).toHaveBeenCalled();
    });
  });

  it('reloads on a 404 of the row instead of showing Not-found', async () => {
    deps.client.unlinkTransfer.and.rejectWith(new ApiError(404, 'Not found'));

    await controller.unlinkTransfer(linkedRow());

    expect(deps.onNotFound).not.toHaveBeenCalled();
    expect(deps.reload).toHaveBeenCalled();
  });
});
