import { EventEmitter2 } from '@nestjs/event-emitter';
import { AuthService } from '../../../src/auth/auth.service.js';
import { RefreshToken } from '../../../src/auth/entities/refresh-token.entity.js';
import { User } from '../../../src/auth/entities/user.entity.js';
import { PasswordResetService } from '../../../src/auth/password-recovery/password-reset.service.js';
import { TokenService } from '../../../src/auth/sessions/token.service.js';
import { UserApprovalConfig } from '../../../src/auth/user-approval.config.js';
import { repoMock } from '../repo-mock.test-support.js';

export interface AuthServiceSetupOptions {
  /** Whether new accounts need approval (default: `false`, so they are stored as approved). */
  requireApproval?: boolean;
}

/**
 * Builds the `AuthService` over mocked repositories and collaborators. Every double is created
 * on each call, so specs never share state.
 * @param {AuthServiceSetupOptions} [options] - Whether registering requires approval.
 * @returns {object} The service, its collaborators and the recording doubles.
 */
export function setupAuthService(options: AuthServiceSetupOptions = {}) {
  const userRepository = repoMock<User>();
  const refreshTokenRepository = repoMock<RefreshToken>();
  const tokenService = {
    issueTokens: jest.fn(async (user: User) => ({
      user,
      accessToken: 'signed-access-token',
      refreshToken: 'new-refresh-token',
    })),
    rotateTokens: jest.fn(async (user: User) => ({
      user,
      accessToken: 'signed-access-token',
      refreshToken: 'new-refresh-token',
    })),
    hashToken: jest.fn((token: string) => `hashed:${token}`),
    revokeToken: jest.fn(async () => undefined),
    revokeUserTokens: jest.fn(async () => undefined),
  };
  const eventEmitter = { emit: jest.fn() };
  const passwordResetService = { recover: jest.fn(), resetPassword: jest.fn() };
  const userApprovalConfig = new UserApprovalConfig(options.requireApproval ?? false);
  const service = new AuthService(
    userRepository as never,
    refreshTokenRepository as never,
    tokenService as unknown as TokenService,
    eventEmitter as unknown as EventEmitter2,
    passwordResetService as unknown as PasswordResetService,
    userApprovalConfig,
  );

  return { service, userRepository, refreshTokenRepository, tokenService, eventEmitter, passwordResetService };
}
