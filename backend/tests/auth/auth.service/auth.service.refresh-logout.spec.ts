import { UnauthorizedException } from '@nestjs/common';
import { IsNull } from 'typeorm';
import { RevokedReason } from '../../../src/auth/entities/refresh-token.entity.js';
import { User, UserStatus } from '../../../src/auth/entities/user.entity.js';
import { setupAuthService } from '../../support/auth/auth-service-setup.js';

describe('AuthService', () => {
  let service: ReturnType<typeof setupAuthService>['service'];
  let userRepository: ReturnType<typeof setupAuthService>['userRepository'];
  let refreshTokenRepository: ReturnType<typeof setupAuthService>['refreshTokenRepository'];
  let tokenService: ReturnType<typeof setupAuthService>['tokenService'];

  const activeToken = { id: 10, userId: 1, revokedAt: null, expiresAt: new Date(Date.now() + 60_000) };

  function stubExpiredRefreshToken(): void {
    refreshTokenRepository.findOneBy.mockResolvedValue({
      ...activeToken,
      expiresAt: new Date(Date.now() - 1000),
    });
  }

  function stubRevokedRefreshToken(revokedReason: RevokedReason = RevokedReason.ROTATED): void {
    refreshTokenRepository.findOneBy.mockResolvedValue({ ...activeToken, revokedAt: new Date(), revokedReason });
  }

  beforeEach(() => {
    ({ service, userRepository, refreshTokenRepository, tokenService } = setupAuthService());
  });

  describe('refresh', () => {
    const user = {
      id: 1,
      username: 'darthjee',
      email: 'darthjee@example.com',
      isAdmin: false,
      status: UserStatus.APPROVED,
    } as User;

    describe('when the active token belongs to a pending user', () => {
      const pending = { ...user, status: UserStatus.PENDING } as User;

      beforeEach(() => {
        refreshTokenRepository.findOneBy.mockResolvedValue(activeToken);
        userRepository.findOneBy.mockResolvedValue(pending);
      });

      it('rotates normally', async () => {
        await service.refresh('a-refresh-token');

        expect(tokenService.rotateTokens).toHaveBeenCalledWith(pending, activeToken);
        expect(tokenService.revokeToken).not.toHaveBeenCalled();
      });
    });

    describe('when the active token belongs to a denied user', () => {
      beforeEach(() => {
        refreshTokenRepository.findOneBy.mockResolvedValue(activeToken);
        userRepository.findOneBy.mockResolvedValue({ ...user, status: UserStatus.DENIED });
      });

      it('rejects with a plain 401', async () => {
        await expect(service.refresh('a-refresh-token')).rejects.toThrow(
          new UnauthorizedException('Invalid or expired refresh token'),
        );
      });

      it('revokes only the presented token, with admin_denied, without replay detection', async () => {
        await expect(service.refresh('a-refresh-token')).rejects.toThrow(UnauthorizedException);

        expect(tokenService.revokeToken).toHaveBeenCalledWith(activeToken.id, RevokedReason.ADMIN_DENIED);
        expect(tokenService.revokeUserTokens).not.toHaveBeenCalled();
        expect(tokenService.rotateTokens).not.toHaveBeenCalled();
      });
    });

    describe('when the refresh token is active', () => {
      beforeEach(() => {
        refreshTokenRepository.findOneBy.mockResolvedValue(activeToken);
        userRepository.findOneBy.mockResolvedValue(user);
      });

      it('resolves with the rotated token pair', async () => {
        const result = await service.refresh('a-refresh-token');

        expect(result.user).toBe(user);
        expect(result.accessToken).toBe('signed-access-token');
        expect(result.refreshToken).not.toBe('a-refresh-token');
      });

      it('delegates the atomic rotation to TokenService with the reloaded user and the presented row', async () => {
        await service.refresh('a-refresh-token');

        expect(tokenService.rotateTokens).toHaveBeenCalledWith(user, activeToken);
        expect(tokenService.issueTokens).not.toHaveBeenCalled();
        expect(tokenService.revokeUserTokens).not.toHaveBeenCalled();
      });

      it('propagates a lost rotation race as 401', async () => {
        tokenService.rotateTokens.mockRejectedValue(new UnauthorizedException('Invalid or expired refresh token'));

        await expect(service.refresh('a-refresh-token')).rejects.toThrow(
          new UnauthorizedException('Invalid or expired refresh token'),
        );
      });
    });

    describe('when the token user no longer exists', () => {
      beforeEach(() => {
        refreshTokenRepository.findOneBy.mockResolvedValue(activeToken);
        userRepository.findOneBy.mockResolvedValue(null);
      });

      it('rejects with UnauthorizedException without rotating', async () => {
        await expect(service.refresh('a-refresh-token')).rejects.toThrow(
          new UnauthorizedException('Invalid refresh token'),
        );
        expect(tokenService.rotateTokens).not.toHaveBeenCalled();
      });
    });

    describe('when the refresh token is unknown', () => {
      beforeEach(() => {
        refreshTokenRepository.findOneBy.mockResolvedValue(null);
      });

      it('rejects with UnauthorizedException', async () => {
        await expect(service.refresh('unknown-token')).rejects.toThrow(
          new UnauthorizedException('Invalid or expired refresh token'),
        );
      });
    });

    describe('when the refresh token was already rotated', () => {
      beforeEach(() => {
        stubRevokedRefreshToken();
      });

      it('rejects with UnauthorizedException, preventing replay', async () => {
        await expect(service.refresh('reused-token')).rejects.toThrow(
          new UnauthorizedException('Invalid or expired refresh token'),
        );
      });

      it('treats the replay as a compromise signal, revoking every active token with replay_detected', async () => {
        await expect(service.refresh('reused-token')).rejects.toThrow(UnauthorizedException);

        expect(tokenService.revokeUserTokens).toHaveBeenCalledWith(
          activeToken.userId,
          RevokedReason.REPLAY_DETECTED,
        );
        expect(tokenService.rotateTokens).not.toHaveBeenCalled();
      });
    });

    describe.each([
      RevokedReason.LOGOUT,
      RevokedReason.PASSWORD_RESET,
      RevokedReason.REPLAY_DETECTED,
      RevokedReason.ADMIN_DENIED,
    ])(
      'when the refresh token was revoked with %s',
      (reason) => {
        beforeEach(() => {
          stubRevokedRefreshToken(reason);
        });

        it('rejects with a plain 401, without replay detection', async () => {
          await expect(service.refresh('revoked-token')).rejects.toThrow(
            new UnauthorizedException('Invalid or expired refresh token'),
          );
          expect(tokenService.revokeUserTokens).not.toHaveBeenCalled();
          expect(tokenService.rotateTokens).not.toHaveBeenCalled();
        });
      },
    );

    describe('when an expired refresh token was rotated', () => {
      beforeEach(() => {
        refreshTokenRepository.findOneBy.mockResolvedValue({
          ...activeToken,
          expiresAt: new Date(Date.now() - 1000),
          revokedAt: new Date(),
          revokedReason: RevokedReason.ROTATED,
        });
      });

      it('rejects with 401 before the revocation check, without replay detection', async () => {
        await expect(service.refresh('old-rotated-token')).rejects.toThrow(
          new UnauthorizedException('Invalid or expired refresh token'),
        );
        expect(tokenService.revokeUserTokens).not.toHaveBeenCalled();
      });
    });

    describe('when the refresh token has expired', () => {
      beforeEach(() => {
        stubExpiredRefreshToken();
      });

      it('rejects with UnauthorizedException', async () => {
        await expect(service.refresh('expired-token')).rejects.toThrow(
          new UnauthorizedException('Invalid or expired refresh token'),
        );
      });

      it('does not treat plain expiry as a compromise signal, leaving the token family untouched', async () => {
        await expect(service.refresh('expired-token')).rejects.toThrow(UnauthorizedException);

        expect(tokenService.revokeUserTokens).not.toHaveBeenCalled();
      });
    });
  });

  describe('logout', () => {
    const sessionUuid = '11111111-2222-4333-8444-555555555555';

    it.each([
      ['an active', { revokedAt: null, revokedReason: null }],
      ['a rotated (stale)', { revokedAt: new Date(), revokedReason: RevokedReason.ROTATED }],
      ['an expired', { expiresAt: new Date(Date.now() - 1000) }],
    ])('revokes every active row of %s token\'s session with logout', async (_label, state) => {
      refreshTokenRepository.findOneBy.mockResolvedValue({ ...activeToken, sessionUuid, ...state });

      await service.logout('a-refresh-token');

      expect(refreshTokenRepository.findOneBy).toHaveBeenCalledWith({ tokenHash: 'hashed:a-refresh-token' });
      expect(refreshTokenRepository.update).toHaveBeenCalledWith(
        { userId: activeToken.userId, sessionUuid, revokedAt: IsNull() },
        { revokedAt: expect.any(Date), revokedReason: RevokedReason.LOGOUT },
      );
    });

    it('does nothing for an unknown token', async () => {
      refreshTokenRepository.findOneBy.mockResolvedValue(null);

      await expect(service.logout('unknown-token')).resolves.toBeUndefined();

      expect(refreshTokenRepository.update).not.toHaveBeenCalled();
    });
  });
});
