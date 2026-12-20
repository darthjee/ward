import { BadRequestException } from '@nestjs/common';
import bcrypt from 'bcryptjs';
import { PasswordResetToken } from '../../../../src/auth/entities/password-reset-token.entity.js';
import { User, UserStatus } from '../../../../src/auth/entities/user.entity.js';
import { PasswordResetService } from '../../../../src/auth/password-recovery/password-reset.service.js';
import { setupPasswordResetService } from '../../../support/auth/password-reset-service-setup.js';
import { RepoMock } from '../../../support/auth/repo-mock.js';

describe('PasswordResetService', () => {
  let userRepository: RepoMock<User>;
  let passwordResetTokenRepository: RepoMock<PasswordResetToken>;
  let eventEmitter: { emit: jest.Mock };
  let service: PasswordResetService;

  beforeEach(() => {
    ({ service, userRepository, passwordResetTokenRepository, eventEmitter } = setupPasswordResetService());
  });

  describe('issueToken', () => {
    const user = { id: 1, username: 'darthjee', email: 'darthjee@example.com' } as User;

    it('creates a password-reset token hashed for that user', async () => {
      await service.issueToken(user);

      expect(passwordResetTokenRepository.save).toHaveBeenCalledWith(
        expect.objectContaining({ userId: 1, tokenHash: expect.any(String), usedAt: null }),
      );
    });

    it('resolves with the plaintext token and a matching reset URL', async () => {
      const result = await service.issueToken(user);

      expect(result.resetUrl).toBe(`http://localhost:3000/#/recover-password?token=${result.token}`);
    });

    it('never persists the plaintext token', async () => {
      const result = await service.issueToken(user);

      const savedTokenHash = passwordResetTokenRepository.save.mock.calls[0][0].tokenHash;

      expect(savedTokenHash).not.toBe(result.token);
    });

    it('does not emit any event', async () => {
      await service.issueToken(user);

      expect(eventEmitter.emit).not.toHaveBeenCalled();
    });
  });

  describe('resetPassword', () => {
    const activeToken = {
      id: 10,
      userId: 1,
      usedAt: null,
      expiresAt: new Date(Date.now() + 60_000),
    };

    const owner = { id: 1, username: 'darthjee', status: UserStatus.APPROVED } as User;

    describe('when the token is active', () => {
      beforeEach(() => {
        passwordResetTokenRepository.findOneBy.mockResolvedValue(activeToken);
        userRepository.findOneBy.mockResolvedValue(owner);
      });

      it('loads the token owner', async () => {
        await service.resetPassword({ token: 'a-token', password: 'new-password' });

        expect(userRepository.findOneBy).toHaveBeenCalledWith({ id: 1 });
      });

      it('resolves with the token owner\'s user id', async () => {
        await expect(
          service.resetPassword({ token: 'a-token', password: 'new-password' }),
        ).resolves.toBe(1);
      });

      it('updates the user with a freshly hashed password digest', async () => {
        await service.resetPassword({ token: 'a-token', password: 'new-password' });

        const [userId, { passwordDigest }] = userRepository.update.mock.calls[0];

        expect(userId).toBe(1);
        expect(passwordDigest).not.toBe('new-password');
        await expect(bcrypt.compare('new-password', passwordDigest)).resolves.toBe(true);
      });

      it('marks the token used', async () => {
        await service.resetPassword({ token: 'a-token', password: 'new-password' });

        expect(passwordResetTokenRepository.update).toHaveBeenCalledWith(10, {
          usedAt: expect.any(Date),
        });
      });
    });

    describe('when the token is active and its owner pending', () => {
      beforeEach(() => {
        passwordResetTokenRepository.findOneBy.mockResolvedValue(activeToken);
        userRepository.findOneBy.mockResolvedValue({ ...owner, status: UserStatus.PENDING });
      });

      it('resets the password without touching the status', async () => {
        await expect(service.resetPassword({ token: 'a-token', password: 'new-password' })).resolves.toBe(1);

        const [, changes] = userRepository.update.mock.calls[0];

        expect(Object.keys(changes)).toEqual(['passwordDigest']);
      });
    });

    describe.each([
      ['denied', { ...owner, status: UserStatus.DENIED }],
      ['missing', null],
    ])('when the token is active but its owner is %s', (_label, tokenOwner) => {
      let hashSpy: jest.SpyInstance;

      beforeEach(() => {
        passwordResetTokenRepository.findOneBy.mockResolvedValue(activeToken);
        userRepository.findOneBy.mockResolvedValue(tokenOwner);
        hashSpy = jest.spyOn(bcrypt, 'hash');
      });

      afterEach(() => {
        hashSpy.mockRestore();
      });

      it('rejects with the same BadRequestException as an unknown token', async () => {
        await expect(
          service.resetPassword({ token: 'a-token', password: 'new-password' }),
        ).rejects.toThrow(new BadRequestException('Invalid or expired token'));
      });

      it('never hashes the new password', async () => {
        await expect(service.resetPassword({ token: 'a-token', password: 'new-password' })).rejects.toThrow();

        expect(hashSpy).not.toHaveBeenCalled();
      });

      it('neither changes the password nor consumes the token', async () => {
        await expect(service.resetPassword({ token: 'a-token', password: 'new-password' })).rejects.toThrow();

        expect(userRepository.update).not.toHaveBeenCalled();
        expect(passwordResetTokenRepository.update).not.toHaveBeenCalled();
      });
    });

    describe('when the token is unknown', () => {
      beforeEach(() => {
        passwordResetTokenRepository.findOneBy.mockResolvedValue(null);
      });

      it('rejects with BadRequestException', async () => {
        await expect(
          service.resetPassword({ token: 'unknown-token', password: 'new-password' }),
        ).rejects.toThrow(new BadRequestException('Invalid or expired token'));
      });
    });

    describe('when the token was already used', () => {
      beforeEach(() => {
        passwordResetTokenRepository.findOneBy.mockResolvedValue({ ...activeToken, usedAt: new Date() });
      });

      it('rejects with the same BadRequestException, preventing replay', async () => {
        await expect(
          service.resetPassword({ token: 'used-token', password: 'new-password' }),
        ).rejects.toThrow(new BadRequestException('Invalid or expired token'));
      });
    });

    describe('when the token has expired', () => {
      beforeEach(() => {
        passwordResetTokenRepository.findOneBy.mockResolvedValue({
          ...activeToken,
          expiresAt: new Date(Date.now() - 1000),
        });
      });

      it('rejects with the same BadRequestException', async () => {
        await expect(
          service.resetPassword({ token: 'expired-token', password: 'new-password' }),
        ).rejects.toThrow(new BadRequestException('Invalid or expired token'));
      });
    });
  });
});
