import { buildScheduleFormLoadEffect } from '../../../../../../../../../assets/js/components/resources/bank/transfer_schedules/pages/controllers/scheduleFormLoad.js';
import ApiError from '../../../../../../../../../assets/js/client/api/ApiError.js';
import { flushMicrotasks } from '../../../../../../../../support/flushMicrotasks.js';

const CONTEXT = { kind: 'personal' };

describe('buildScheduleFormLoadEffect', () => {
  let callbacks;
  let clients;

  beforeEach(() => {
    callbacks = jasmine.createSpyObj('callbacks', ['onLoaded', 'onNotFound', 'onError']);
    clients = {
      bank: { listAccounts: jasmine.createSpy('listAccounts').and.callFake((_context, { type }) => Promise.resolve([type])) },
      schedules: { getSchedule: jasmine.createSpy('getSchedule').and.resolveTo({ transfer_schedule: { id: 7 } }) },
    };
  });

  it('loads the accounts, archived included, without a schedule on the new form', async () => {
    buildScheduleFormLoadEffect(CONTEXT, undefined, callbacks, clients)();
    await flushMicrotasks();

    expect(clients.bank.listAccounts).toHaveBeenCalledWith(CONTEXT, { type: 'regular', archived: true });
    expect(clients.schedules.getSchedule).not.toHaveBeenCalled();
    expect(callbacks.onLoaded).toHaveBeenCalledWith({ accounts: ['regular', 'debt', 'investment'], schedule: null });
  });

  it('loads the schedule on edit', async () => {
    buildScheduleFormLoadEffect(CONTEXT, '7', callbacks, clients)();
    await flushMicrotasks();

    expect(callbacks.onLoaded.calls.mostRecent().args[0].schedule).toEqual({ id: 7 });
  });

  it('reports a 404', async () => {
    clients.schedules.getSchedule.and.callFake(() => Promise.reject(new ApiError(404, 'x')));
    buildScheduleFormLoadEffect(CONTEXT, '7', callbacks, clients)();
    await flushMicrotasks();

    expect(callbacks.onNotFound).toHaveBeenCalled();
  });
});
