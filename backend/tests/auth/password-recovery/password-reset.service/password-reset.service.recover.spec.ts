import { PasswordResetToken } from '../../../../src/auth/entities/password-reset-token.entity.js';
import { User, UserStatus } from '../../../../src/auth/entities/user.entity.js';
import { PasswordResetService } from '../../../../src/auth/password-recovery/password-reset.service.js';
import { setupPasswordResetService } from '../../../support/auth/password-reset-service-setup.js';
import { RepoMock } from '../../../support/auth/repo-mock.js';

describe('PasswordResetService', () => {
  let userRepository: RepoMock<User>;
  let passwordResetTokenRepository: RepoMock<PasswordResetToken>;
  let eventEmitter: { emit: jest.Mock };
  let logger: { info: jest.Mock; debug: jest.Mock; warn: jest.Mock; error: jest.Mock };
  let service: PasswordResetService;

  beforeEach(() => {
    ({ service, userRepository, passwordResetTokenRepository, eventEmitter, logger } = setupPasswordResetService());
  });

  describe('recover', () => {
    const user = { id: 1, username: 'darthjee', email: 'darthjee@example.com', status: UserStatus.APPROVED } as User;

    it('logs that a password recovery was requested', async () => {
      userRepository.findOneBy.mockResolvedValue(null);

      await service.recover({ email: 'nobody@example.com' });

      expect(logger.info).toHaveBeenCalledWith('password recovery requested', {
        context: 'PasswordResetService',
      });
    });

    describe('when the email matches an account', () => {
      beforeEach(() => {
        userRepository.findOneBy.mockResolvedValue(user);
      });

      it('creates a password-reset token hashed for that user', async () => {
        await service.recover({ email: 'darthjee@example.com' });

        expect(passwordResetTokenRepository.save).toHaveBeenCalledWith(
          expect.objectContaining({ userId: 1, tokenHash: expect.any(String), usedAt: null }),
        );
      });

      it('emits a password-recovery.requested event with the reset URL', async () => {
        await service.recover({ email: 'darthjee@example.com' });

        expect(eventEmitter.emit).toHaveBeenCalledWith(
          'password-recovery.requested',
          expect.objectContaining({
            userId: 1,
            token: expect.any(String),
            resetUrl: expect.stringMatching(/^http:\/\/localhost:3000\/#\/recover-password\?token=.+$/),
            email: 'darthjee@example.com',
          }),
        );
      });

      it('never persists the plaintext token', async () => {
        await service.recover({ email: 'darthjee@example.com' });

        const savedTokenHash = passwordResetTokenRepository.save.mock.calls[0][0].tokenHash;
        const emittedToken = eventEmitter.emit.mock.calls[0][1].token;

        expect(savedTokenHash).not.toBe(emittedToken);
      });

      it('logs that the recovery user was found', async () => {
        await service.recover({ email: 'darthjee@example.com' });

        expect(logger.info).toHaveBeenCalledWith('password recovery user found', {
          context: 'PasswordResetService',
          email: 'darthjee@example.com',
          userId: 1,
        });
      });
    });

    describe('when the email does not match an account', () => {
      beforeEach(() => {
        userRepository.findOneBy.mockResolvedValue(null);
      });

      it('resolves without throwing', async () => {
        await expect(service.recover({ email: 'nobody@example.com' })).resolves.toBeUndefined();
      });

      it('creates no password-reset token', async () => {
        await service.recover({ email: 'nobody@example.com' });

        expect(passwordResetTokenRepository.save).not.toHaveBeenCalled();
      });

      it('emits no event', async () => {
        await service.recover({ email: 'nobody@example.com' });

        expect(eventEmitter.emit).not.toHaveBeenCalled();
      });

      it('logs that the recovery user was not found', async () => {
        await service.recover({ email: 'nobody@example.com' });

        expect(logger.info).toHaveBeenCalledWith('password recovery user not found', {
          context: 'PasswordResetService',
          email: 'nobody@example.com',
        });
      });
    });

    describe('when the email matches a pending account', () => {
      beforeEach(() => {
        userRepository.findOneBy.mockResolvedValue({ ...user, status: UserStatus.PENDING });
      });

      it('creates a token and emits the event, like for an approved account', async () => {
        await service.recover({ email: 'darthjee@example.com' });

        expect(passwordResetTokenRepository.save).toHaveBeenCalledTimes(1);
        expect(eventEmitter.emit).toHaveBeenCalledWith('password-recovery.requested', expect.anything());
      });
    });

    describe('when the email matches a denied account', () => {
      beforeEach(() => {
        userRepository.findOneBy.mockResolvedValue({ ...user, status: UserStatus.DENIED });
      });

      it('resolves without throwing', async () => {
        await expect(service.recover({ email: 'darthjee@example.com' })).resolves.toBeUndefined();
      });

      it('creates no password-reset token and emits no event', async () => {
        await service.recover({ email: 'darthjee@example.com' });

        expect(passwordResetTokenRepository.save).not.toHaveBeenCalled();
        expect(eventEmitter.emit).not.toHaveBeenCalled();
      });

      it('logs exactly what an unknown email logs', async () => {
        await service.recover({ email: 'darthjee@example.com' });

        expect(logger.info.mock.calls).toEqual([
          ['password recovery requested', { context: 'PasswordResetService' }],
          ['password recovery user not found', { context: 'PasswordResetService', email: 'darthjee@example.com' }],
        ]);
      });
    });
  });
});
