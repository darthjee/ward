import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import bcrypt from 'bcryptjs';
import { AccountService } from '../../../../src/auth/account/account.service.js';
import { User, UserStatus } from '../../../../src/auth/entities/user.entity.js';
import { AccountServiceSetup, setupAccountService } from '../../../support/auth/account-service-setup.js';

describe('AccountService', () => {
  let userRepository: AccountServiceSetup['userRepository'];
  let authService: AccountServiceSetup['authService'];
  let accountEditAbuseGuardService: AccountServiceSetup['accountEditAbuseGuardService'];
  let service: AccountService;
  let user: User;

  beforeEach(async () => {
    ({ service, user, userRepository, authService, accountEditAbuseGuardService } = await setupAccountService());
  });

  describe('updateAccount', () => {
    describe('when only the username is provided', () => {
      it('updates the username and returns the resulting { username, email }', async () => {
        const result = await service.updateAccount(1, {
          currentPassword: 'current-password',
          username: 'new-username',
        });

        expect(result).toEqual({ username: 'new-username', email: 'darthjee@example.com', locale: null });
      });

      it('resets the abuse-guard lockout counter on success', async () => {
        await service.updateAccount(1, {
          currentPassword: 'current-password',
          username: 'new-username',
        });

        expect(accountEditAbuseGuardService.reset).toHaveBeenCalledWith(1);
      });
    });

    describe('when only the email is provided', () => {
      it('updates the email and returns the resulting { username, email }', async () => {
        const result = await service.updateAccount(1, {
          currentPassword: 'current-password',
          email: 'new-email@example.com',
        });

        expect(result).toEqual({ username: 'darthjee', email: 'new-email@example.com', locale: null });
      });
    });

    describe('when only the newPassword is provided', () => {
      it('hashes and stores the new password digest', async () => {
        const originalDigest = user.passwordDigest;

        await service.updateAccount(1, {
          currentPassword: 'current-password',
          newPassword: 'brand-new-password',
        });

        const [, savedUser] = userRepository.update.mock.calls[0];

        expect(savedUser.passwordDigest).not.toBe(originalDigest);
        await expect(bcrypt.compare('brand-new-password', savedUser.passwordDigest)).resolves.toBe(true);
      });

      it('returns the unchanged { username, email }', async () => {
        const result = await service.updateAccount(1, {
          currentPassword: 'current-password',
          newPassword: 'brand-new-password',
        });

        expect(result).toEqual({ username: 'darthjee', email: 'darthjee@example.com', locale: null });
      });
    });

    describe('when username, email, and newPassword are all provided', () => {
      it('applies all three updates', async () => {
        const result = await service.updateAccount(1, {
          currentPassword: 'current-password',
          username: 'new-username',
          email: 'new-email@example.com',
          newPassword: 'brand-new-password',
        });

        expect(result).toEqual({ username: 'new-username', email: 'new-email@example.com', locale: null });

        const [, savedUser] = userRepository.update.mock.calls[0];
        await expect(bcrypt.compare('brand-new-password', savedUser.passwordDigest)).resolves.toBe(true);
      });
    });

    describe('when no username, email, or newPassword is provided', () => {
      it('rejects with BadRequestException without loading the user', async () => {
        await expect(
          service.updateAccount(1, { currentPassword: 'current-password' }),
        ).rejects.toThrow(BadRequestException);

        expect(userRepository.findOneBy).not.toHaveBeenCalled();
      });
    });

    describe('when the username/email are set to the value the user already has', () => {
      it('does not treat it as a duplicate (self-exclusion)', async () => {
        await service.updateAccount(1, {
          currentPassword: 'current-password',
          username: 'darthjee',
          email: 'darthjee@example.com',
        });

        expect(authService.assertAvailableForUpdate).toHaveBeenCalledWith(1, undefined, undefined);
        expect(userRepository.update).toHaveBeenCalled();
      });
    });

    describe('when a deny commits between the user load and the persist', () => {
      let storedRow: User;

      beforeEach(() => {
        storedRow = { ...user, status: UserStatus.APPROVED };
        // The caller gets its own copy of the row (as a real DB read would); right after the
        // load, an admin's deny commits on the stored row.
        userRepository.findOneBy.mockImplementation(async () => {
          const loaded = { ...storedRow };
          storedRow.status = UserStatus.DENIED;

          return loaded;
        });
        userRepository.update.mockImplementation(async (_id, columns) => {
          Object.assign(storedRow, columns);

          return { affected: 1 };
        });
        userRepository.save.mockImplementation(async (entity) => Object.assign(storedRow, entity));
      });

      it('keeps the user denied while applying the account edit', async () => {
        await service.updateAccount(1, { currentPassword: 'current-password', username: 'new-username' });

        expect(storedRow.username).toBe('new-username');
        expect(storedRow.status).toBe(UserStatus.DENIED);
      });
    });

    describe('when the session no longer matches a real user', () => {
      beforeEach(() => {
        userRepository.findOneBy.mockResolvedValue(null);
      });

      it('rejects with UnauthorizedException', async () => {
        await expect(
          service.updateAccount(999, { currentPassword: 'current-password', username: 'new-username' }),
        ).rejects.toThrow(UnauthorizedException);
      });
    });
  });
});
