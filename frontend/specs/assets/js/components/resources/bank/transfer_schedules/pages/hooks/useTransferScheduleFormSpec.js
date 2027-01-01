import useTransferScheduleForm, {
  buildScheduleFormHandlers, readScheduleId, scheduleFormView,
} from '../../../../../../../../../assets/js/components/resources/bank/transfer_schedules/pages/hooks/useTransferScheduleForm.js';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  DEFAULT_OWNER_CONTEXT, OwnerContext,
} from '../../../../../../../../../assets/js/components/common/ownerContext/hooks/useOwnerContext.js';
import { emptyScheduleFields } from '../../../../../../../../../assets/js/components/resources/bank/transfer_schedules/pages/controllers/scheduleFields.js';

const ACCOUNTS = [{ id: 1, type: 'regular', currency: 'BRL', name: 'A' }];

function probe(role) {
  let result;
  const Probe = () => {
    result = useTransferScheduleForm({ edit: false, idPrefix: 'x-' });
    return null;
  };

  renderToStaticMarkup(React.createElement(
    OwnerContext.Provider,
    { value: { ...DEFAULT_OWNER_CONTEXT, context: { kind: 'organization', orgId: 5 }, userId: 1, role } },
    React.createElement(Probe),
  ));

  return result;
}

describe('useTransferScheduleForm', () => {
  it('forbids only a known role without the write level', () => {
    expect(probe('member').forbidden).toBeTrue();
    expect(probe('user').forbidden).toBeFalse();
    expect(probe(null).forbidden).toBeFalse();
    expect(probe(null).state.fields).toBeNull();
    expect(probe('user').cancelHref).toBe('#/orgs/5/bank/transfer-schedules');
  });

  it('reads the schedule id on edit only', () => {
    expect(readScheduleId(true, '#/bank/transfer-schedules/7/edit')).toBe('7');
    expect(readScheduleId(false, '#/bank/transfer-schedules/new')).toBeUndefined();
  });

  it('views the loaded data', () => {
    const view = scheduleFormView({ fields: emptyScheduleFields() }, { accounts: ACCOUNTS, schedule: null });

    expect(view.stopped).toBeFalse();
    expect(view.sources.groups.length).toBe(1);
    expect(scheduleFormView({ fields: null }, { schedule: { status: 'stopped' } })).toEqual({ fields: null, stopped: true });
  });

  describe('handlers', () => {
    let deps;

    beforeEach(() => {
      deps = {
        controller: jasmine.createSpyObj('controller', ['create', 'update']),
        fields: emptyScheduleFields(),
        data: { accounts: ACCOUNTS, schedule: null },
        edit: false,
        setFields: jasmine.createSpy('setFields'),
        onFieldChange: jasmine.createSpy('onFieldChange'),
        reload: jasmine.createSpy('reload'),
      };
    });

    it('submits create or update', () => {
      const event = jasmine.createSpyObj('event', ['preventDefault']);

      buildScheduleFormHandlers(deps).onSubmit(event);
      buildScheduleFormHandlers({ ...deps, edit: true }).onRetry();
      buildScheduleFormHandlers({ ...deps, data: null }).onRetry();

      expect(event.preventDefault).toHaveBeenCalled();
      expect(deps.controller.create).toHaveBeenCalledTimes(1);
      expect(deps.controller.update).toHaveBeenCalledTimes(1);
    });

    it('routes the source change through the destination check', () => {
      const handlers = buildScheduleFormHandlers(deps);

      handlers.onFieldChange({ target: { name: 'source_account_id', value: '1' } });
      handlers.onFieldChange({ target: { name: 'notes', value: 'n' } });

      expect(deps.setFields.calls.mostRecent().args[0](deps.fields).source_account_id).toBe('1');
      expect(deps.onFieldChange).toHaveBeenCalledTimes(1);
    });
  });
});
