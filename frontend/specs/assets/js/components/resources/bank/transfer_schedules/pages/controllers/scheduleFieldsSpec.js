import {
  buildScheduleBody, emptyScheduleFields, fieldsFromSchedule,
} from '../../../../../../../../../assets/js/components/resources/bank/transfer_schedules/pages/controllers/scheduleFields.js';

const SCHEDULE = {
  source_account: { id: 1 },
  destination_account: { id: 2 },
  amount: '150.00',
  currency: 'BRL',
  frequency: 'monthly',
  due_day: 5,
  due_month: null,
  starts_on: '2027-01-01',
  ends_on: '2027-12-31',
  description: 'Save',
  notes: 'Note',
  blocked_reason: null,
};

const edit = (changes, schedule = SCHEDULE, currency = 'BRL') => buildScheduleBody(
  { ...fieldsFromSchedule(schedule), ...changes },
  { schedule, currency },
);

const NEW = {
  ...emptyScheduleFields(), source_account_id: '1', destination_account_id: '2', amount: '10,5', due_day: '5',
};

describe('scheduleFields', () => {
  it('builds a create body, omitting blanks and due_month when monthly', () => {
    expect(buildScheduleBody({ ...NEW, due_month: '3' }, { currency: 'BRL' }).body).toEqual({
      source_account_id: 1, destination_account_id: 2, amount: '10.5', frequency: 'monthly', due_day: 5,
    });
  });

  it('sends due_month and the optional fields when given', () => {
    const fields = {
      ...NEW, frequency: 'yearly', due_month: '3', starts_on: '2027-02-01', ends_on: '2028-01-01', description: ' d ', notes: 'n',
    };

    expect(buildScheduleBody(fields, { currency: 'BRL' }).body).toEqual(jasmine.objectContaining({
      due_month: 3, starts_on: '2027-02-01', ends_on: '2028-01-01', description: 'd', notes: 'n',
    }));
  });

  it('validates every field', () => {
    const { errors, body } = buildScheduleBody({
      ...emptyScheduleFields(), frequency: 'yearly', due_day: '32', starts_on: '2027-02-01', ends_on: '2027-01-01',
      description: 'x'.repeat(256), notes: 'x'.repeat(2001),
    });

    expect(body).toBeNull();
    expect(Object.keys(errors).sort()).toEqual([
      'amount', 'description', 'destination_account_id', 'due_day', 'due_month', 'ends_on', 'notes', 'source_account_id',
    ]);
  });

  it('sends nothing when nothing changed, comparing amounts by value', () => {
    expect(edit({ amount: '150' }).body).toEqual({});
  });

  it('sends only changed fields, with null for blanked ones', () => {
    expect(edit({ description: '', notes: ' ', ends_on: '', starts_on: '', due_day: '6' }).body).toEqual({
      description: null, notes: null, ends_on: null, due_day: 6,
    });
    expect(edit({ amount: '151', destination_account_id: '3', starts_on: '2027-02-01' }).body).toEqual({
      amount: '151', destination_account_id: 3, starts_on: '2027-02-01',
    });
  });

  it('forces the amount on a currency mismatch', () => {
    const schedule = { ...SCHEDULE, blocked_reason: 'currency_mismatch' };

    expect(edit({}, schedule).body).toEqual({ amount: '150.00' });
  });

  it('forces the amount when the accounts change into another currency', () => {
    expect(edit({ source_account_id: '4' }, SCHEDULE, 'USD').body).toEqual({ source_account_id: 4, amount: '150.00' });
  });

  it('still saves notes with unavailable accounts', () => {
    const schedule = {
      ...SCHEDULE, source_account: null, destination_account: null, blocked_reason: 'account_unavailable',
    };

    expect(edit({ notes: 'New' }, schedule).body).toEqual({ notes: 'New' });
  });

  it('requires both accounts once either changes', () => {
    const schedule = { ...SCHEDULE, source_account: null };

    expect(edit({ destination_account_id: '3' }, schedule).errors.source_account_id).toBe('Choose an account.');
  });
});
