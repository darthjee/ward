import { BadRequestException } from '@nestjs/common';
import { RevokedReason } from '../../../src/auth/entities/refresh-token.entity.js';
import { setupAuthService } from '../../support/auth/auth-service-setup.js';

describe('AuthService', () => {
  let service: ReturnType<typeof setupAuthService>['service'];
  let passwordResetService: ReturnType<typeof setupAuthService>['passwordResetService'];
  let tokenService: ReturnType<typeof setupAuthService>['tokenService'];

  beforeEach(() => {
    ({ service, passwordResetService, tokenService } = setupAuthService());
  });

  // Detailed recover() behavior (token creation, event shape,
  // enumeration-safety) is covered by
  // `password-recovery/password-reset.service/password-reset.service.spec.ts`,
  // where that logic actually lives — this only proves the delegation.
  describe('recover', () => {
    it('delegates to PasswordResetService#recover with the given dto', async () => {
      const dto = { email: 'darthjee@example.com' };

      await service.recover(dto);

      expect(passwordResetService.recover).toHaveBeenCalledWith(dto);
    });
  });

  // Detailed token-validation/rejection-reason behavior is covered by
  // `password-recovery/password-reset.service/password-reset.service.spec.ts` —
  // this proves AuthService's own contribution: revoking the user's other
  // sessions on success, and never revoking anything when the token is
  // rejected.
  describe('resetPassword', () => {
    describe('when the token is valid', () => {
      beforeEach(() => {
        passwordResetService.resetPassword.mockResolvedValue(1);
      });

      it('revokes only the active refresh tokens of that user, with password_reset', async () => {
        await service.resetPassword({ token: 'a-token', password: 'new-password' });

        expect(tokenService.revokeUserTokens).toHaveBeenCalledWith(1, RevokedReason.PASSWORD_RESET);
      });
    });

    describe('when the token is rejected', () => {
      beforeEach(() => {
        passwordResetService.resetPassword.mockRejectedValue(
          new BadRequestException('Invalid or expired token'),
        );
      });

      it('propagates the BadRequestException', async () => {
        await expect(
          service.resetPassword({ token: 'bad-token', password: 'new-password' }),
        ).rejects.toThrow(new BadRequestException('Invalid or expired token'));
      });

      it('does not revoke any refresh tokens', async () => {
        await expect(
          service.resetPassword({ token: 'bad-token', password: 'new-password' }),
        ).rejects.toThrow(BadRequestException);

        expect(tokenService.revokeUserTokens).not.toHaveBeenCalled();
      });
    });
  });
});
