import ScheduleActionsController from '../../../../../../../../../assets/js/components/resources/bank/transfer_schedules/pages/controllers/ScheduleActionsController.js';
import ApiError from '../../../../../../../../../assets/js/client/api/ApiError.js';
import sessionExpiredError from '../../../../../../../../support/sessionExpiredError.js';

describe('ScheduleActionsController', () => {
  let deps;
  let controller;

  beforeEach(() => {
    deps = jasmine.createSpyObj('deps', ['setPending', 'setActionError', 'setConfirm', 'reload', 'navigate']);
    deps.client = jasmine.createSpyObj('client', [
      'pauseSchedule', 'resumeSchedule', 'stopSchedule', 'deleteSchedule', 'skipOccurrence', 'unskipOccurrence',
    ]);
    controller = new ScheduleActionsController({ context: { kind: 'personal' }, scheduleId: '7', ...deps });
  });

  const fail = (status, code) => () => Promise.reject(new ApiError(status, 'x', code));

  [['pause', 'pauseSchedule'], ['resume', 'resumeSchedule'], ['stop', 'stopSchedule']].forEach(([action, method]) => {
    it(`reloads after ${action}`, async () => {
      await controller[action]();

      expect(deps.client[method]).toHaveBeenCalledWith(jasmine.anything(), '7');
      expect(deps.reload).toHaveBeenCalled();
    });
  });

  it('skips and unskips a date', async () => {
    await controller.skip('2027-01-05');
    await controller.unskip('2027-02-05');

    expect(deps.client.skipOccurrence).toHaveBeenCalledWith(jasmine.anything(), '7', '2027-01-05');
    expect(deps.client.unskipOccurrence).toHaveBeenCalledWith(jasmine.anything(), '7', '2027-02-05');
    expect(deps.reload).toHaveBeenCalledTimes(2);
  });

  it('returns to the list after delete', async () => {
    await controller.remove();

    expect(deps.navigate).toHaveBeenCalledWith('#/bank/transfer-schedules');
    expect(deps.reload).not.toHaveBeenCalled();
  });

  it('reloads on a 409, keeping the message', async () => {
    deps.client.pauseSchedule.and.callFake(fail(409, 'SCHEDULE_STOPPED'));
    await controller.pause();

    expect(deps.setActionError).toHaveBeenCalledWith(jasmine.objectContaining({ code: 'SCHEDULE_STOPPED' }));
    expect(deps.reload).toHaveBeenCalled();
  });

  [[422, 'INVALID_OCCURRENCE'], [409, 'OCCURRENCE_ALREADY_RECORDED'], [500]].forEach(([status, code]) => {
    it(`reloads after a ${status} skip`, async () => {
      deps.client.skipOccurrence.and.callFake(fail(status, code));
      await controller.skip('2027-01-05');

      expect(deps.setActionError.calls.count()).toBe(2);
      expect(deps.reload).toHaveBeenCalled();
    });
  });

  it('shows a forbidden or transient error without reloading, offering a retry', async () => {
    deps.client.pauseSchedule.and.callFake(fail(403));
    await controller.pause();
    const [error] = deps.setActionError.calls.mostRecent().args;

    expect(error.kind).toBe('forbidden');
    expect(deps.reload).not.toHaveBeenCalled();
    expect(deps.setPending).toHaveBeenCalledWith(false);

    await error.retry();

    expect(deps.client.pauseSchedule).toHaveBeenCalledTimes(2);
  });

  it('reloads on a 404, so the load shows Not-found', async () => {
    deps.client.deleteSchedule.and.callFake(fail(404));
    await controller.remove();

    expect(deps.reload).toHaveBeenCalled();
    expect(deps.setActionError.calls.allArgs()).toEqual([[null]]);
  });

  it('only resets pending on an expired session', async () => {
    deps.client.stopSchedule.and.callFake(() => Promise.reject(sessionExpiredError()));
    await controller.stop();

    expect(deps.setPending).toHaveBeenCalledWith(false);
    expect(deps.reload).not.toHaveBeenCalled();
    expect(deps.setConfirm).toHaveBeenCalledWith(null);
  });
});
