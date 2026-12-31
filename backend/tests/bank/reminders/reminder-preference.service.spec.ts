import type { Repository } from 'typeorm';
import type { ReminderPreference } from '../../../src/bank/entities/reminder-preference.entity.js';
import { ReminderPreferenceService } from '../../../src/bank/reminders/reminder-preference.service.js';
import { createInMemoryReminderPreferenceRepo } from '../../support/bank/in-memory/in-memory-reminder-repos.js';

describe('ReminderPreferenceService', () => {
  let repository: ReturnType<typeof createInMemoryReminderPreferenceRepo>;
  let service: ReminderPreferenceService;

  beforeEach(() => {
    repository = createInMemoryReminderPreferenceRepo();
    service = new ReminderPreferenceService(repository as unknown as Repository<ReminderPreference>);
  });

  it('reads a missing row as disabled and 3, without creating it', async () => {
    await expect(service.get(7)).resolves.toEqual({ enabled: false, lead_days: 3 });
    expect(repository.rows).toEqual([]);
  });

  it('creates the row with the defaults for absent fields', async () => {
    await expect(service.update(7, { lead_days: 14 })).resolves.toEqual({ enabled: false, lead_days: 14 });
    expect(repository.rows).toMatchObject([{ userId: 7, enabled: false, leadDays: 14, lastSweptAt: null }]);
  });

  it('keeps absent fields and resets the sweep cursor', async () => {
    await service.update(7, { enabled: true, lead_days: 7 });
    await repository.update({ userId: 7 }, { lastSweptAt: new Date() });

    await expect(service.update(7, { enabled: false })).resolves.toEqual({ enabled: false, lead_days: 7 });
    expect(repository.rows[0].lastSweptAt).toBeNull();
  });

  it('updates the row a concurrent request created first', async () => {
    await service.update(7, { lead_days: 14 });
    jest.spyOn(repository, 'findOneBy').mockResolvedValueOnce(null);

    await expect(service.update(7, { enabled: true })).resolves.toEqual({ enabled: true, lead_days: 14 });
    expect(repository.rows).toHaveLength(1);
  });

  it('rethrows any other write error', async () => {
    jest.spyOn(repository, 'save').mockRejectedValueOnce(new Error('boom'));

    await expect(service.update(7, { enabled: true })).rejects.toThrow('boom');
  });

  it('refuses a change carrying neither field', async () => {
    await expect(service.update(7, {})).rejects.toMatchObject({ status: 400 });
    expect(repository.rows).toEqual([]);
  });
});
