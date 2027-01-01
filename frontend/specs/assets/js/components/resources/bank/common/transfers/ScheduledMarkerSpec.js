import React from 'react';
import ScheduledMarker from '../../../../../../../../assets/js/components/resources/bank/common/transfers/ScheduledMarker.jsx';
import linkedRow from '../../../../../../../support/linkedRow.js';
import { renderedOutput } from '../../../../../../../support/renderedOutput.js';

function render(transaction, context = { kind: 'personal' }) {
  return renderedOutput(React.createElement(ScheduledMarker, { transaction, context }));
}

describe('ScheduledMarker', () => {
  const generated = linkedRow({}, {}, { schedule_id: 4 });

  it('links to the schedule in Personal', () => {
    const marker = render(generated);

    expect(marker.containsElement('a', 'Scheduled')).toBeTrue();
    expect(marker.containsAttribute('href', '#/bank/transfer-schedules/4')).toBeTrue();
  });

  it('links to the schedule in an organization', () => {
    const marker = render(generated, { kind: 'organization', orgId: 5 });

    expect(marker.containsAttribute('href', '#/orgs/5/bank/transfer-schedules/4')).toBeTrue();
  });

  it('renders nothing for a null or missing schedule_id, or an unlinked row', () => {
    expect(render(linkedRow({}, {}, { schedule_id: null })).isEmpty()).toBeTrue();
    expect(render(linkedRow()).isEmpty()).toBeTrue();
    expect(render({ id: 1, transfer: null }).isEmpty()).toBeTrue();
  });
});
