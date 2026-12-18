import { ConfigService } from '@nestjs/config';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PasswordResetToken } from '../../../src/auth/entities/password-reset-token.entity.js';
import { User } from '../../../src/auth/entities/user.entity.js';
import { PasswordResetService } from '../../../src/auth/password-recovery/password-reset.service.js';
import { repoMock } from '../repo-mock.test-support.js';

// Setup shared by the `PasswordResetService` unit specs (`password-reset.service`,
// `password-reset.service.recover`).

/**
 * Builds the `PasswordResetService` over mocked repositories and collaborators, with
 * `FRONTEND_BASE_URL` set to `http://localhost:3000`. Every double is created on each call, so
 * specs never share state.
 * @returns {object} The service and its recording doubles.
 */
export function setupPasswordResetService() {
  const userRepository = repoMock<User>();
  const passwordResetTokenRepository = repoMock<PasswordResetToken>();
  const eventEmitter = { emit: jest.fn() };
  const configService = {
    get: jest.fn((key: string, defaultValue?: unknown) => {
      if (key === 'FRONTEND_BASE_URL') {
        return 'http://localhost:3000';
      }

      return defaultValue;
    }),
  };
  const logger = { info: jest.fn(), debug: jest.fn(), warn: jest.fn(), error: jest.fn() };
  const service = new PasswordResetService(
    userRepository as never,
    passwordResetTokenRepository as never,
    eventEmitter as unknown as EventEmitter2,
    configService as unknown as ConfigService,
    logger as never,
  );

  return { service, userRepository, passwordResetTokenRepository, eventEmitter, configService, logger };
}
