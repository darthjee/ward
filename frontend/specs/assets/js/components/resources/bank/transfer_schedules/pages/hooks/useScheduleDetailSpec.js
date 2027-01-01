import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import useScheduleDetail, {
  buildScheduleDetailHandlers, buildScheduleDetailLoadEffect, readDetailId,
} from '../../../../../../../../../assets/js/components/resources/bank/transfer_schedules/pages/hooks/useScheduleDetail.js';
import ApiError from '../../../../../../../../../assets/js/client/api/ApiError.js';
import { flushMicrotasks } from '../../../../../../../../support/flushMicrotasks.js';

const REQUEST = { context: { kind: 'personal' }, id: '7', page: 2 };

describe('useScheduleDetail', () => {
  let callbacks;
  let client;

  beforeEach(() => {
    callbacks = jasmine.createSpyObj('callbacks', ['onLoaded', 'onNotFound', 'onError', 'onSettled']);
    client = {
      getSchedule: jasmine.createSpy('getSchedule').and.resolveTo({ transfer_schedule: { id: 7 } }),
      listOccurrences: jasmine.createSpy('listOccurrences').and.resolveTo({ occurrences: [] }),
    };
  });

  it('starts loading', () => {
    let result;
    const Probe = () => {
      result = useScheduleDetail();
      return null;
    };

    renderToStaticMarkup(React.createElement(Probe));

    expect(result.state).toEqual(jasmine.objectContaining({
      data: null, error: null, actionError: null, pending: false, confirm: null, page: 1,
    }));
  });

  it('reads the id', () => {
    expect(readDetailId('#/orgs/5/bank/transfer-schedules/7?page=2')).toBe('7');
  });

  it('loads the schedule and a history page', async () => {
    buildScheduleDetailLoadEffect(REQUEST, callbacks, client)();
    await flushMicrotasks();

    expect(client.listOccurrences).toHaveBeenCalledWith(REQUEST.context, '7', 2);
    expect(callbacks.onLoaded).toHaveBeenCalledWith({ schedule: { id: 7 }, history: { occurrences: [] } });
    expect(callbacks.onSettled).toHaveBeenCalled();
  });

  it('reports a 404', async () => {
    client.getSchedule.and.callFake(() => Promise.reject(new ApiError(404, 'x')));
    buildScheduleDetailLoadEffect(REQUEST, callbacks, client)();
    await flushMicrotasks();

    expect(callbacks.onNotFound).toHaveBeenCalled();
  });

  it('wires the handlers, confirming only Stop and Delete', () => {
    const controller = jasmine.createSpyObj('controller', ['pause', 'resume', 'skip', 'unskip', 'stop', 'remove']);
    const deps = {
      controller,
      data: { schedule: { next_occurrence: { nominal_date: '2027-01-05' } } },
      confirm: 'stop',
      setConfirm: jasmine.createSpy('setConfirm'),
      actionError: { retry: jasmine.createSpy('retry') },
      setActionError: jasmine.createSpy('setActionError'),
      setError: jasmine.createSpy('setError'),
      reload: jasmine.createSpy('reload'),
    };
    const handlers = buildScheduleDetailHandlers(deps);

    handlers.onStop();
    handlers.onDelete();

    expect(controller.stop).not.toHaveBeenCalled();
    expect(deps.setConfirm.calls.allArgs()).toEqual([['stop'], ['delete']]);

    handlers.onConfirm();
    buildScheduleDetailHandlers({ ...deps, confirm: 'delete' }).onConfirm();
    handlers.onSkip();
    handlers.onUnskip('2027-02-05');
    handlers.onPause();
    handlers.onResume();
    handlers.onRetryAction();
    handlers.onRetry();
    handlers.onDismiss();
    handlers.onDismissAction();
    handlers.onCancelConfirm();

    expect(controller.stop).toHaveBeenCalled();
    expect(controller.remove).toHaveBeenCalled();
    expect(controller.skip).toHaveBeenCalledWith('2027-01-05');
    expect(controller.unskip).toHaveBeenCalledWith('2027-02-05');
    expect(deps.actionError.retry).toHaveBeenCalled();
    expect(deps.reload).toHaveBeenCalled();
  });
});
