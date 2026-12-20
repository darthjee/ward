import bcrypt from 'bcryptjs';
import { AccountEditAbuseGuardService } from '../../../src/auth/account/account-edit-abuse-guard.service.js';
import { AccountService } from '../../../src/auth/account/account.service.js';
import { AuthService } from '../../../src/auth/auth.service.js';
import { User } from '../../../src/auth/entities/user.entity.js';
import { UserUpdateService } from '../../../src/auth/user-update.service.js';

// Setup shared by the `AccountService` unit specs (`account.service`, `account.service.update`,
// `account.service.update-rejections`).

/**
 * The mocked `auth_users` repository: `save` echoes the entity and `update` reports one affected
 * row (unlike `repo-mock.test-support.ts`).
 */
export type AccountUserRepoMock = {
  findOneBy: jest.Mock;
  save: jest.Mock;
  update: jest.Mock;
} & Partial<User>;

/** The service under test, its user and the recording doubles. */
export interface AccountServiceSetup {
  service: AccountService;
  user: User;
  userRepository: AccountUserRepoMock;
  authService: { assertAvailableForUpdate: jest.Mock };
  accountEditAbuseGuardService: {
    isLockedOut: jest.Mock;
    registerFailure: jest.Mock;
    reset: jest.Mock;
  };
}

/**
 * Builds the `AccountService` over a real `UserUpdateService` and mocked collaborators. The
 * repository finds `user` (id 1, `darthjee`, password `current-password`), the caller is not
 * locked out, and every double is created on each call, so specs never share state.
 * @returns {Promise<AccountServiceSetup>} The service, its user and the recording doubles.
 */
export async function setupAccountService(): Promise<AccountServiceSetup> {
  const user = {
    id: 1,
    username: 'darthjee',
    email: 'darthjee@example.com',
    passwordDigest: await bcrypt.hash('current-password', 4),
    isAdmin: false,
  } as User;

  const userRepository = {
    findOneBy: jest.fn(),
    save: jest.fn(async (entity) => entity),
    update: jest.fn(async () => ({ affected: 1 })),
  } as AccountUserRepoMock;
  userRepository.findOneBy.mockResolvedValue(user);
  const authService = { assertAvailableForUpdate: jest.fn().mockResolvedValue(undefined) };
  const accountEditAbuseGuardService = {
    isLockedOut: jest.fn().mockResolvedValue(false),
    registerFailure: jest.fn().mockResolvedValue(undefined),
    reset: jest.fn().mockResolvedValue(undefined),
  };

  const service = new AccountService(
    userRepository as never,
    authService as unknown as AuthService,
    new UserUpdateService(userRepository as never),
    accountEditAbuseGuardService as unknown as AccountEditAbuseGuardService,
  );

  return { service, user, userRepository, authService, accountEditAbuseGuardService };
}
