import { BadRequestException, ConflictException, HttpException } from '@nestjs/common';
import { AccountService } from '../../../../src/auth/account/account.service.js';
import { LockedException } from '../../../../src/core/http/locked.exception.js';
import { AccountServiceSetup, setupAccountService } from '../../../support/auth/account-service-setup.js';

describe('AccountService', () => {
  let userRepository: AccountServiceSetup['userRepository'];
  let authService: AccountServiceSetup['authService'];
  let accountEditAbuseGuardService: AccountServiceSetup['accountEditAbuseGuardService'];
  let service: AccountService;

  beforeEach(async () => {
    ({ service, userRepository, authService, accountEditAbuseGuardService } = await setupAccountService());
  });

  describe('updateAccount', () => {
    describe('when the current password is wrong', () => {
      it('rejects with BadRequestException and does not save any changes', async () => {
        await expect(
          service.updateAccount(1, { currentPassword: 'wrong-password', username: 'new-username' }),
        ).rejects.toThrow(new BadRequestException('Invalid current password'));

        expect(userRepository.update).not.toHaveBeenCalled();
      });

      it('registers a failure with the abuse guard', async () => {
        await expect(
          service.updateAccount(1, { currentPassword: 'wrong-password', username: 'new-username' }),
        ).rejects.toThrow(BadRequestException);

        expect(accountEditAbuseGuardService.registerFailure).toHaveBeenCalledWith(1);
      });
    });

    describe('when the new username is already taken by another user', () => {
      beforeEach(() => {
        authService.assertAvailableForUpdate.mockRejectedValue(
          new ConflictException('Username already in use'),
        );
      });

      it('rejects with ConflictException and does not save any changes', async () => {
        await expect(
          service.updateAccount(1, { currentPassword: 'current-password', username: 'taken-username' }),
        ).rejects.toThrow(new ConflictException('Username already in use'));

        expect(userRepository.update).not.toHaveBeenCalled();
      });

      it('registers a failure with the abuse guard', async () => {
        await expect(
          service.updateAccount(1, { currentPassword: 'current-password', username: 'taken-username' }),
        ).rejects.toThrow(ConflictException);

        expect(accountEditAbuseGuardService.registerFailure).toHaveBeenCalledWith(1);
      });
    });

    describe('when the new email is already taken by another user', () => {
      beforeEach(() => {
        authService.assertAvailableForUpdate.mockRejectedValue(
          new ConflictException('Email already in use'),
        );
      });

      it('rejects with ConflictException and does not save any changes', async () => {
        await expect(
          service.updateAccount(1, { currentPassword: 'current-password', email: 'taken@example.com' }),
        ).rejects.toThrow(new ConflictException('Email already in use'));

        expect(userRepository.update).not.toHaveBeenCalled();
      });

      it('registers a failure with the abuse guard', async () => {
        await expect(
          service.updateAccount(1, { currentPassword: 'current-password', email: 'taken@example.com' }),
        ).rejects.toThrow(ConflictException);

        expect(accountEditAbuseGuardService.registerFailure).toHaveBeenCalledWith(1);
      });
    });

    describe('when the caller is locked out', () => {
      beforeEach(() => {
        accountEditAbuseGuardService.isLockedOut.mockResolvedValue(true);
      });

      it('rejects with a 423 LockedException without loading the user', async () => {
        await expect(
          service.updateAccount(1, { currentPassword: 'current-password', username: 'new-username' }),
        ).rejects.toThrow(new LockedException('Account temporarily locked due to too many failed attempts'));

        expect(userRepository.findOneBy).not.toHaveBeenCalled();
      });

      it('rejects with status 423', async () => {
        try {
          await service.updateAccount(1, { currentPassword: 'current-password', username: 'new-username' });
          throw new Error('expected updateAccount to reject');
        } catch (error) {
          expect((error as HttpException).getStatus()).toBe(423);
        }
      });

      it('does not register another failure or save any changes', async () => {
        await expect(
          service.updateAccount(1, { currentPassword: 'current-password', username: 'new-username' }),
        ).rejects.toThrow(HttpException);

        expect(accountEditAbuseGuardService.registerFailure).not.toHaveBeenCalled();
        expect(userRepository.update).not.toHaveBeenCalled();
      });
    });
  });
});
