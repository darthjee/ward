import { classifyScheduleError } from '../../../../../../../../assets/js/components/resources/bank/transfer_schedules/common/scheduleErrors.js';
import ApiError from '../../../../../../../../assets/js/client/api/ApiError.js';

describe('classifyScheduleError', () => {
  it('gives a readable message to a known code', () => {
    const classified = classifyScheduleError(new ApiError(409, 'stopped', 'SCHEDULE_STOPPED'));

    expect(classified.kind).toBe('conflict');
    expect(classified.messages).toEqual(['This scheduled transfer is stopped and can no longer be changed.']);
  });

  it('keeps the details of a 400', () => {
    const classified = classifyScheduleError(new ApiError(400, 'Bad', 'VALIDATION_FAILED', ['due_day is wrong']));

    expect(classified.messages).toEqual(['due_day is wrong']);
  });
});
