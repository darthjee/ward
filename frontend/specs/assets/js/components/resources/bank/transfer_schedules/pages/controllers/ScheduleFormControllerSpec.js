import ScheduleFormController from '../../../../../../../../../assets/js/components/resources/bank/transfer_schedules/pages/controllers/ScheduleFormController.js';
import {
  emptyScheduleFields, fieldsFromSchedule,
} from '../../../../../../../../../assets/js/components/resources/bank/transfer_schedules/pages/controllers/scheduleFields.js';
import ApiError from '../../../../../../../../../assets/js/client/api/ApiError.js';
import sessionExpiredError from '../../../../../../../../support/sessionExpiredError.js';

const SCHEDULE = {
  id: 7, source_account: { id: 1 }, destination_account: { id: 2 }, amount: '1.00', currency: 'BRL', frequency: 'monthly', due_day: 5, starts_on: '2027-01-01',
};

const FIELDS = {
  ...emptyScheduleFields(), source_account_id: '1', destination_account_id: '2', amount: '1', due_day: '5',
};

describe('ScheduleFormController', () => {
  let deps;
  let controller;

  beforeEach(() => {
    deps = jasmine.createSpyObj('deps', [
      'setFieldErrors', 'setSubmitError', 'setPending', 'onNotFound', 'onConflict', 'navigate',
    ]);
    deps.client = jasmine.createSpyObj('client', ['createSchedule', 'updateSchedule']);
    deps.client.createSchedule.and.resolveTo({ transfer_schedule: { id: 9 } });
    deps.client.updateSchedule.and.resolveTo({ transfer_schedule: { id: 7 } });
    controller = new ScheduleFormController({ context: { kind: 'organization', orgId: 5 }, ...deps });
  });

  const fail = (status, code) => Promise.reject(new ApiError(status, 'x', code));

  it('creates and opens the detail page', async () => {
    await controller.create(FIELDS, 'BRL');

    expect(deps.navigate).toHaveBeenCalledWith('#/orgs/5/bank/transfer-schedules/9');
  });

  it('does not send an invalid form', async () => {
    await controller.create(emptyScheduleFields(), null);

    expect(deps.client.createSchedule).not.toHaveBeenCalled();
  });

  it('updates with the changed fields', async () => {
    await controller.update(SCHEDULE, { ...fieldsFromSchedule(SCHEDULE), notes: 'n' }, 'BRL');

    expect(deps.client.updateSchedule).toHaveBeenCalledWith(jasmine.anything(), 7, { notes: 'n' });
    expect(deps.navigate).toHaveBeenCalledWith('#/orgs/5/bank/transfer-schedules/7');
  });

  it('opens the detail without a request when unchanged', async () => {
    await controller.update(SCHEDULE, fieldsFromSchedule(SCHEDULE), 'BRL');

    expect(deps.client.updateSchedule).not.toHaveBeenCalled();
    expect(deps.navigate).toHaveBeenCalledWith('#/orgs/5/bank/transfer-schedules/7');
  });

  [[400, 'VALIDATION_FAILED'], [422, 'ACCOUNT_NOT_FOUND']].forEach(([status, code]) => {
    it(`shows a ${status} in the form alert`, async () => {
      deps.client.createSchedule.and.callFake(() => fail(status, code));
      await controller.create(FIELDS, 'BRL');

      expect(deps.setSubmitError).toHaveBeenCalledWith(jasmine.objectContaining({ kind: 'validation' }));
      expect(deps.setPending).toHaveBeenCalledWith(false);
    });
  });

  it('keeps the values on a 409 create', async () => {
    deps.client.createSchedule.and.callFake(() => fail(409, 'TRANSFER_SCHEDULE_LIMIT'));
    await controller.create(FIELDS, 'BRL');

    expect(deps.onConflict).not.toHaveBeenCalled();
  });

  it('reloads on a 409 edit', async () => {
    deps.client.updateSchedule.and.callFake(() => fail(409, 'SCHEDULE_STOPPED'));
    await controller.update(SCHEDULE, { ...fieldsFromSchedule(SCHEDULE), notes: 'n' }, 'BRL');

    expect(deps.onConflict).toHaveBeenCalled();
    expect(deps.setSubmitError).toHaveBeenCalledWith(jasmine.objectContaining({ code: 'SCHEDULE_STOPPED' }));
  });

  it('reports a 404', async () => {
    deps.client.createSchedule.and.callFake(() => fail(404));
    await controller.create(FIELDS, 'BRL');

    expect(deps.onNotFound).toHaveBeenCalled();
  });

  it('only clears pending on an expired session', async () => {
    deps.client.createSchedule.and.callFake(() => Promise.reject(sessionExpiredError()));
    await controller.create(FIELDS, 'BRL');

    expect(deps.setPending).toHaveBeenCalledWith(false);
    expect(deps.setSubmitError.calls.allArgs()).toEqual([[null]]);
  });

  it('clears pending on an empty answer', async () => {
    deps.client.createSchedule.and.resolveTo(undefined);
    await controller.create(FIELDS, 'BRL');

    expect(deps.setPending).toHaveBeenCalledWith(false);
    expect(deps.navigate).not.toHaveBeenCalled();
  });
});
