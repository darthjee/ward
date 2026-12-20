import { BadRequestException, UnauthorizedException, UnprocessableEntityException } from '@nestjs/common';
import { AccountService } from '../../../../src/auth/account/account.service.js';
import { User, UserStatus } from '../../../../src/auth/entities/user.entity.js';
import { ErrorCodes } from '../../../../src/core/http/error-codes.js';
import { AccountServiceSetup, setupAccountService } from '../../../support/auth/account-service-setup.js';

describe('AccountService', () => {
  let userRepository: AccountServiceSetup['userRepository'];
  let accountEditAbuseGuardService: AccountServiceSetup['accountEditAbuseGuardService'];
  let service: AccountService;
  let user: User;

  beforeEach(async () => {
    ({ service, user, userRepository, accountEditAbuseGuardService } = await setupAccountService());
  });

  describe('getAccount', () => {
    it('returns exactly { username, email, locale }', async () => {
      user.locale = 'pt-BR';
      user.status = UserStatus.APPROVED;

      expect(await service.getAccount(1)).toEqual({
        username: 'darthjee',
        email: 'darthjee@example.com',
        locale: 'pt-BR',
      });
    });

    it('returns locale null for a user without a preference', async () => {
      expect((await service.getAccount(1)).locale).toBeNull();
    });

    it('rejects an unknown user', async () => {
      userRepository.findOneBy.mockResolvedValue(null);

      await expect(service.getAccount(1)).rejects.toBeInstanceOf(UnauthorizedException);
    });
  });

  describe('updateAccount with a locale', () => {
    it('saves a locale-only change without a password or lockout check', async () => {
      const result = await service.updateAccount(1, { locale: 'de-DE' });

      expect(result).toEqual({ username: 'darthjee', email: 'darthjee@example.com', locale: 'de-DE' });
      expect(accountEditAbuseGuardService.isLockedOut).not.toHaveBeenCalled();
      expect(accountEditAbuseGuardService.reset).not.toHaveBeenCalled();
    });

    it('saves an explicit null', async () => {
      user.locale = 'de-DE';

      const result = await service.updateAccount(1, { locale: null });

      expect(result.locale).toBeNull();
    });

    it('ignores a wrong currentPassword on a locale-only change', async () => {
      await expect(service.updateAccount(1, { currentPassword: 'wrong', locale: 'fr-FR' })).resolves.toMatchObject({
        locale: 'fr-FR',
      });
      expect(accountEditAbuseGuardService.registerFailure).not.toHaveBeenCalled();
    });

    it.each(['pt-br', 'xx-XX', '', 1, {}])('rejects %p with 422 INVALID_LOCALE before any password check', async (locale) => {
      const error = await service.updateAccount(1, { currentPassword: 'wrong', username: 'x', locale }).catch((e) => e);

      expect(error).toBeInstanceOf(UnprocessableEntityException);
      expect(error.getResponse()).toEqual({ code: ErrorCodes.INVALID_LOCALE, message: 'Unsupported display locale' });
      expect(accountEditAbuseGuardService.registerFailure).not.toHaveBeenCalled();
    });

    it('requires currentPassword for a credential change', async () => {
      await expect(service.updateAccount(1, { username: 'new-username' })).rejects.toBeInstanceOf(BadRequestException);
    });

    it('records a failure for a wrong password on a credential change', async () => {
      await expect(service.updateAccount(1, { currentPassword: 'wrong', username: 'new-username', locale: 'fr-FR' }))
        .rejects.toBeInstanceOf(BadRequestException);
      expect(accountEditAbuseGuardService.registerFailure).toHaveBeenCalledWith(1);
    });

    it('saves a credential change together with the locale', async () => {
      const result = await service.updateAccount(1, {
        currentPassword: 'current-password',
        username: 'new-username',
        locale: 'es-ES',
      });

      expect(result).toEqual({ username: 'new-username', email: 'darthjee@example.com', locale: 'es-ES' });
    });
  });
});
