import React from 'react';
import ScheduleActions from '../../../../../../../../assets/js/components/resources/bank/transfer_schedules/common/ScheduleActions.jsx';
import { renderedOutput } from '../../../../../../../support/renderedOutput.js';

const NEXT = { nominal_date: '2020-01-05' };

function render(status, props = {}) {
  return renderedOutput(React.createElement(ScheduleActions, {
    schedule: { id: 7, status, next_occurrence: status === 'active' ? NEXT : null },
    context: { kind: 'personal' },
    canWrite: true,
    canDelete: true,
    pending: false,
    handlers: {},
    ...props,
  }));
}

const offered = (page) => ['Edit', 'Pause', 'Resume', 'Skip next', 'Stop', 'Delete']
  .filter((label) => page.contains(`>${label}<`));

describe('ScheduleActions', () => {
  it('offers the actions of each status', () => {
    expect(offered(render('active'))).toEqual(['Edit', 'Pause', 'Skip next', 'Stop', 'Delete']);
    expect(offered(render('paused'))).toEqual(['Edit', 'Resume', 'Stop', 'Delete']);
    expect(offered(render('stopped'))).toEqual(['Delete']);
  });

  it('follows the role', () => {
    expect(offered(render('active', { canDelete: false }))).toEqual(['Edit', 'Pause', 'Skip next', 'Stop']);
    expect(render('active', { canWrite: false, canDelete: false }).isEmpty()).toBeTrue();
    expect(render('stopped', { canDelete: false }).isEmpty()).toBeTrue();
  });

  it('hides Skip next without a next occurrence', () => {
    const page = render('active', { schedule: { id: 7, status: 'active', next_occurrence: null } });

    expect(offered(page)).not.toContain('Skip next');
  });

  it('disables the buttons while pending', () => {
    expect(render('active', { pending: true }).contains('disabled=""')).toBeTrue();
  });
});
