import ScheduleHistoryHelper from '../../../../../../../../../assets/js/components/resources/bank/transfer_schedules/pages/helpers/ScheduleHistoryHelper.jsx';
import { renderedOutput } from '../../../../../../../../support/renderedOutput.js';

const occurrence = (extra) => ({
  nominal_date: '2999-01-05', effective_date: '2999-01-05', state: 'skipped', reason: null, transfer_id: null, source_account: null, ...extra,
});

function render(occurrences, state = {}) {
  return renderedOutput(ScheduleHistoryHelper.render({
    context: { kind: 'organization', orgId: 5 },
    page: 1,
    data: { schedule: { id: 7, status: 'active' }, history: { occurrences, pagination: { total_pages: 2 } } },
    pending: false,
    canDelete: true,
    ...state,
  }, { onUnskip: Function.prototype }));
}

describe('ScheduleHistoryHelper', () => {
  it('links the account of a generated pair, in its section', () => {
    const page = render([occurrence({ state: 'generated', transfer_id: 9, source_account: { id: 3, type: 'debt' } })]);

    expect(page.containsAttribute('href', '#/orgs/5/bank/debts/3?page=1')).toBeTrue();
  });

  it('does not link without a pair, an account or a known type', () => {
    const page = render([
      occurrence({ source_account: { id: 3, type: 'debt' } }),
      occurrence({ nominal_date: '2999-02-05', transfer_id: 9 }),
      occurrence({ nominal_date: '2999-03-05', transfer_id: 9, source_account: { id: 3, type: 'nope' } }),
    ]);

    expect(page.contains('View account')).toBeFalse();
  });

  it('offers Unskip only when allowed', () => {
    expect(render([occurrence()]).contains('Unskip')).toBeTrue();
    expect(render([occurrence()], { canDelete: false }).contains('Unskip')).toBeFalse();
    expect(render([occurrence({ nominal_date: '2000-01-05' })]).contains('Unskip')).toBeFalse();
    expect(render([occurrence()], {
      data: { schedule: { id: 7, status: 'stopped' }, history: { occurrences: [occurrence()], pagination: {} } },
    }).contains('Unskip')).toBeFalse();
  });

  it('shows readable state and reason, and paginates', () => {
    const page = render([occurrence({ state: 'suppressed', reason: 'account_archived' })]);

    expect(page.containsInOrder('Not generated', 'An account is archived')).toBeTrue();
    expect(page.containsAttribute('href', '#/orgs/5/bank/transfer-schedules/7?page=2')).toBeTrue();
    expect(render([]).contains('No occurrences yet')).toBeTrue();
  });
});
