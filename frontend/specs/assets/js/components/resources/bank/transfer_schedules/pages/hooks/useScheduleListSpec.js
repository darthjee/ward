import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import useScheduleList, {
  buildScheduleListLoadEffect,
} from '../../../../../../../../../assets/js/components/resources/bank/transfer_schedules/pages/hooks/useScheduleList.js';
import {
  DEFAULT_OWNER_CONTEXT, OwnerContext,
} from '../../../../../../../../../assets/js/components/common/ownerContext/hooks/useOwnerContext.js';
import ApiError from '../../../../../../../../../assets/js/client/api/ApiError.js';
import { installFakeWindow, uninstallFakeWindow } from '../../../../../../../../support/fakeWindow.js';
import { flushMicrotasks } from '../../../../../../../../support/flushMicrotasks.js';

const ORG = { kind: 'organization', orgId: 5 };

function probe(role = 'owner') {
  let result;
  const Probe = () => {
    result = useScheduleList();
    return null;
  };

  renderToStaticMarkup(React.createElement(
    OwnerContext.Provider,
    { value: { ...DEFAULT_OWNER_CONTEXT, context: ORG, userId: 1, role } },
    React.createElement(Probe),
  ));

  return result;
}

describe('useScheduleList', () => {
  let callbacks;

  beforeEach(() => {
    callbacks = jasmine.createSpyObj('callbacks', ['onLoaded', 'onNotFound', 'onError']);
  });

  afterEach(() => {
    uninstallFakeWindow();
  });

  it('starts loading the first page in the route context', () => {
    expect(probe()).toEqual(jasmine.objectContaining({
      context: ORG, page: 1, data: null, error: null, notFound: false, canWrite: true,
    }));
  });

  it('reads the page from the hash', () => {
    installFakeWindow({ location: { hash: '#/orgs/5/bank/transfer-schedules?page=3' } });

    expect(probe().page).toBe(3);
  });

  it('wires Retry and dismiss', () => {
    const { handlers } = probe();

    expect(() => handlers.onRetry()).not.toThrow();
    expect(() => handlers.onDismiss()).not.toThrow();
  });

  it('loads the requested page', async () => {
    const client = { listSchedules: jasmine.createSpy('listSchedules').and.resolveTo({ id: 1 }) };

    buildScheduleListLoadEffect(ORG, 2, callbacks, client)();
    await flushMicrotasks();

    expect(client.listSchedules).toHaveBeenCalledWith(ORG, 2);
    expect(callbacks.onLoaded).toHaveBeenCalledWith({ id: 1 });
  });

  it('reports a 404 as Not-found', async () => {
    const client = { listSchedules: () => Promise.reject(new ApiError(404, 'Not found')) };

    buildScheduleListLoadEffect(ORG, 1, callbacks, client)();
    await flushMicrotasks();

    expect(callbacks.onNotFound).toHaveBeenCalled();
  });

  it('drops a late answer', async () => {
    const client = { listSchedules: () => Promise.resolve({}) };

    buildScheduleListLoadEffect(ORG, 1, callbacks, client)()();
    await flushMicrotasks();

    expect(callbacks.onLoaded).not.toHaveBeenCalled();
  });
});
