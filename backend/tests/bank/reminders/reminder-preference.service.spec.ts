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
    await expect(service.get(7)).resolves.toEqual({ enabled: false, in_app_enabled: false, lead_days: 3 });
    expect(repository.rows).toEqual([]);
  });

  it('creates the row with the defaults for absent fields', async () => {
    await expect(service.update(7, { lead_days: 14 })).resolves.toEqual({ enabled: false, in_app_enabled: false, lead_days: 14 });
    expect(repository.rows).toMatchObject([{ userId: 7, enabled: false, inAppEnabled: false, leadDays: 14, lastSweptAt: null }]);
  });

  it('keeps absent fields and resets the sweep cursor', async () => {
    await service.update(7, { enabled: true, lead_days: 7 });
    await repository.update({ userId: 7 }, { lastSweptAt: new Date() });

    await expect(service.update(7, { enabled: false })).resolves.toEqual({ enabled: false, in_app_enabled: false, lead_days: 7 });
    expect(repository.rows[0].lastSweptAt).toBeNull();
  });

  it('creates a disabled-email row for an in-app-only change', async () => {
    await expect(service.update(7, { in_app_enabled: true })).resolves.toEqual({ enabled: false, in_app_enabled: true, lead_days: 3 });
    expect(repository.rows).toMatchObject([{ userId: 7, enabled: false, inAppEnabled: true, lastSweptAt: null }]);
  });

  it.each([
    ['in_app_enabled', 'enabled'],
    ['enabled', 'in_app_enabled'],
  ] as const)('changes %s alone, in both directions, keeping %s', async (changed, kept) => {
    await service.update(7, { [kept]: true });

    await expect(service.update(7, { [changed]: true })).resolves.toMatchObject({ [changed]: true, [kept]: true });
    await expect(service.update(7, { [changed]: false })).resolves.toMatchObject({ [changed]: false, [kept]: true });
    await expect(service.update(7, { [kept]: false })).resolves.toMatchObject({ [changed]: false, [kept]: false });
  });

  it('resets the sweep cursor on an in-app change', async () => {
    await service.update(7, { enabled: true });
    await repository.update({ userId: 7 }, { lastSweptAt: new Date() });

    await service.update(7, { in_app_enabled: true });

    expect(repository.rows[0].lastSweptAt).toBeNull();
  });

  it('updates the row a concurrent request created first', async () => {
    await service.update(7, { lead_days: 14 });
    jest.spyOn(repository, 'findOneBy').mockResolvedValueOnce(null);

    await expect(service.update(7, { enabled: true })).resolves.toEqual({ enabled: true, in_app_enabled: false, lead_days: 14 });
    expect(repository.rows).toHaveLength(1);
  });

  it('rethrows any other write error', async () => {
    jest.spyOn(repository, 'save').mockRejectedValueOnce(new Error('boom'));

    await expect(service.update(7, { enabled: true })).rejects.toThrow('boom');
  });

  it('refuses a change carrying none of the fields', async () => {
    await expect(service.update(7, {})).rejects.toMatchObject({ status: 400 });
    expect(repository.rows).toEqual([]);
  });
});
