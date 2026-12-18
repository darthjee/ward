import { AdminService } from '../../../src/auth/admin/admin.service.js';
import { AuthService } from '../../../src/auth/auth.service.js';
import { PasswordResetService } from '../../../src/auth/password-recovery/password-reset.service.js';
import { TokenService } from '../../../src/auth/sessions/token.service.js';
import { UserUpdateService } from '../../../src/auth/user-update.service.js';
import { MailService } from '../../../src/mail/mail.service.js';

// Doubles shared by the `AdminService` unit specs (`admin.service`, `admin.service.recovery`,
// `admin.service.edit`).

/** The mocked `auth_users` repository methods `AdminService` uses. */
export type AdminUserRepoMock = {
  find: jest.Mock;
  findOneBy: jest.Mock;
  update: jest.Mock;
};

/** Every recording double `AdminService` is built over. */
export interface AdminServiceDoubles {
  userRepository: AdminUserRepoMock;
  authService: { assertAvailableForUpdate: jest.Mock };
  passwordResetService: { issueToken: jest.Mock };
  mailService: { sendEmailTemplate: jest.Mock };
  userUpdateService: { applyUserUpdate: jest.Mock };
  tokenService: { revokeUserTokens: jest.Mock };
}

/** Collaborators to use instead of the matching double when building the service. */
export interface AdminServiceOverrides {
  /** A real (or custom) `UserUpdateService`, e.g. one built over the mocked repository. */
  userUpdateService?: UserUpdateService;
}

/**
 * Creates fresh doubles on each call, so specs never share state.
 * @returns {AdminServiceDoubles} The repository and collaborator doubles.
 */
export function createAdminServiceDoubles(): AdminServiceDoubles {
  return {
    userRepository: { find: jest.fn(), findOneBy: jest.fn(), update: jest.fn() },
    authService: { assertAvailableForUpdate: jest.fn().mockResolvedValue(undefined) },
    passwordResetService: { issueToken: jest.fn() },
    mailService: { sendEmailTemplate: jest.fn() },
    userUpdateService: { applyUserUpdate: jest.fn().mockResolvedValue(undefined) },
    tokenService: { revokeUserTokens: jest.fn().mockResolvedValue(undefined) },
  };
}

/**
 * Builds the `AdminService` over the given doubles.
 * @param {AdminServiceDoubles} doubles - The doubles created by `createAdminServiceDoubles`.
 * @param {AdminServiceOverrides} [overrides] - Collaborators replacing the matching doubles.
 * @returns {AdminService} The service under test.
 */
export function buildAdminService(doubles: AdminServiceDoubles, overrides: AdminServiceOverrides = {}): AdminService {
  return new AdminService(
    doubles.userRepository as never,
    doubles.authService as unknown as AuthService,
    doubles.passwordResetService as unknown as PasswordResetService,
    doubles.mailService as unknown as MailService,
    overrides.userUpdateService ?? (doubles.userUpdateService as unknown as UserUpdateService),
    doubles.tokenService as unknown as TokenService,
  );
}
