import { UserStatus } from '../../../src/auth/entities/user.entity.js';
import { setupAuthService } from '../../support/auth/auth-service-setup.js';

describe('AuthService#findReminderRecipient', () => {
  let setup: ReturnType<typeof setupAuthService>;

  beforeEach(() => {
    setup = setupAuthService();
  });

  const stored = (fields: object): void => {
    setup.userRepository.findOneBy.mockResolvedValue({ id: 7, email: 'a@example.com', status: UserStatus.APPROVED, ...fields });
  };

  it('answers only the email of an approved user', async () => {
    stored({ username: 'alice', passwordDigest: 'digest' });

    await expect(setup.service.findReminderRecipient(7)).resolves.toEqual({ email: 'a@example.com' });
    expect(setup.userRepository.findOneBy).toHaveBeenCalledWith({ id: 7 });
  });

  it.each([
    ['a pending user', { status: UserStatus.PENDING }],
    ['a denied user', { status: UserStatus.DENIED }],
    ['an empty email', { email: '' }],
  ])('answers null for %s', async (_label, fields) => {
    stored(fields);

    await expect(setup.service.findReminderRecipient(7)).resolves.toBeNull();
  });

  it('answers null for a missing user', async () => {
    setup.userRepository.findOneBy.mockResolvedValue(null);

    await expect(setup.service.findReminderRecipient(7)).resolves.toBeNull();
  });
});
