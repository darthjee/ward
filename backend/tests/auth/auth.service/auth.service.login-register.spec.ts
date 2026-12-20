import {
  ConflictException,
  ForbiddenException,
  HttpException,
  UnauthorizedException,
} from '@nestjs/common';
import bcrypt from 'bcryptjs';
import { USER_DENIED_MESSAGE } from '../../../src/auth/auth.service.js';
import { User, UserStatus } from '../../../src/auth/entities/user.entity.js';
import { ErrorCodes } from '../../../src/core/http/error-codes.js';
import { setupAuthService } from '../../support/auth/auth-service-setup.js';

describe('AuthService', () => {
  let service: ReturnType<typeof setupAuthService>['service'];
  let userRepository: ReturnType<typeof setupAuthService>['userRepository'];
  let tokenService: ReturnType<typeof setupAuthService>['tokenService'];
  let eventEmitter: ReturnType<typeof setupAuthService>['eventEmitter'];

  beforeEach(() => {
    ({ service, userRepository, tokenService, eventEmitter } = setupAuthService());
  });

  describe('login', () => {
    let user: User;

    beforeEach(async () => {
      user = {
        id: 1,
        username: 'darthjee',
        email: 'darthjee@example.com',
        passwordDigest: await bcrypt.hash('correct-password', 4),
        isAdmin: false,
        status: UserStatus.APPROVED,
      } as User;
    });

    describe('when the username exists and the password matches', () => {
      beforeEach(() => {
        userRepository.findOneBy.mockResolvedValue(user);
      });

      it('resolves with the user and a signed access token', async () => {
        const result = await service.login({ username: 'darthjee', password: 'correct-password' });

        expect(result.user).toBe(user);
        expect(result.accessToken).toBe('signed-access-token');
      });

      it('looks the user up by username', async () => {
        await service.login({ username: 'darthjee', password: 'correct-password' });

        expect(userRepository.findOneBy).toHaveBeenCalledWith({ username: 'darthjee' });
      });

      it('delegates session minting to TokenService with the authenticated user', async () => {
        await service.login({ username: 'darthjee', password: 'correct-password' });

        expect(tokenService.issueTokens).toHaveBeenCalledWith(user);
      });
    });

    describe('when the password is wrong', () => {
      beforeEach(() => {
        userRepository.findOneBy.mockResolvedValue(user);
      });

      it('rejects with UnauthorizedException', async () => {
        await expect(
          service.login({ username: 'darthjee', password: 'wrong-password' }),
        ).rejects.toThrow(new UnauthorizedException('Invalid username or password'));
      });

      it('does not mint a session', async () => {
        await expect(
          service.login({ username: 'darthjee', password: 'wrong-password' }),
        ).rejects.toThrow(UnauthorizedException);

        expect(tokenService.issueTokens).not.toHaveBeenCalled();
      });
    });

    describe('when the username is unknown', () => {
      beforeEach(() => {
        userRepository.findOneBy.mockResolvedValue(null);
      });

      it('rejects with UnauthorizedException', async () => {
        await expect(
          service.login({ username: 'nobody', password: 'whatever' }),
        ).rejects.toThrow(new UnauthorizedException('Invalid username or password'));
      });
    });

    describe('when the user is denied', () => {
      beforeEach(() => {
        user.status = UserStatus.DENIED;
        userRepository.findOneBy.mockResolvedValue(user);
      });

      it('answers a wrong password with the same 401 as an unknown user', async () => {
        await expect(
          service.login({ username: 'darthjee', password: 'wrong-password' }),
        ).rejects.toThrow(new UnauthorizedException('Invalid username or password'));
      });

      it('answers the correct password with 403 USER_DENIED', async () => {
        const error = await service
          .login({ username: 'darthjee', password: 'correct-password' })
          .catch((caught: unknown) => caught);

        expect(error).toBeInstanceOf(ForbiddenException);
        expect((error as HttpException).getResponse()).toEqual({
          code: ErrorCodes.USER_DENIED,
          message: 'This account has been denied access',
        });
        expect(USER_DENIED_MESSAGE).toBe('This account has been denied access');
      });

      it('does not mint a session', async () => {
        await expect(
          service.login({ username: 'darthjee', password: 'correct-password' }),
        ).rejects.toThrow(ForbiddenException);

        expect(tokenService.issueTokens).not.toHaveBeenCalled();
      });
    });

    describe('when the user is pending', () => {
      beforeEach(() => {
        user.status = UserStatus.PENDING;
        userRepository.findOneBy.mockResolvedValue(user);
      });

      it('mints a normal session', async () => {
        const result = await service.login({ username: 'darthjee', password: 'correct-password' });

        expect(tokenService.issueTokens).toHaveBeenCalledWith(user);
        expect(result.accessToken).toBe('signed-access-token');
      });
    });
  });

  describe('register', () => {
    describe('when the account is created successfully', () => {
      beforeEach(() => {
        userRepository.findOne.mockResolvedValue(null);
      });

      it('resolves with the created user and a signed access token', async () => {
        const result = await service.register({
          username: 'darthjee',
          email: 'darthjee@example.com',
          password: 'my-password',
        });

        expect(result.user).toEqual(
          expect.objectContaining({ username: 'darthjee', email: 'darthjee@example.com' }),
        );
        expect(result.accessToken).toBe('signed-access-token');
      });

      it('delegates session minting to TokenService with the created user', async () => {
        await service.register({
          username: 'darthjee',
          email: 'darthjee@example.com',
          password: 'my-password',
        });

        expect(tokenService.issueTokens).toHaveBeenCalledWith(
          expect.objectContaining({ username: 'darthjee', isAdmin: false }),
        );
      });

      it('creates the user with a hashed password digest', async () => {
        await service.register({
          username: 'darthjee',
          email: 'darthjee@example.com',
          password: 'my-password',
        });

        const { passwordDigest } = userRepository.create.mock.calls[0][0];

        expect(passwordDigest).not.toBe('my-password');
        await expect(bcrypt.compare('my-password', passwordDigest)).resolves.toBe(true);
      });

      it('stores the user as approved when approval is not required', async () => {
        await service.register({ username: 'darthjee', email: 'darthjee@example.com', password: 'my-password' });

        expect(userRepository.create.mock.calls[0][0].status).toBe(UserStatus.APPROVED);
      });

      it('stores the user as pending when approval is required', async () => {
        ({ service, userRepository } = setupAuthService({ requireApproval: true }));
        userRepository.findOne.mockResolvedValue(null);

        await service.register({ username: 'darthjee', email: 'darthjee@example.com', password: 'my-password' });

        expect(userRepository.create.mock.calls[0][0].status).toBe(UserStatus.PENDING);
      });

      it('emits a user.registered event with the created user', async () => {
        const result = await service.register({
          username: 'darthjee',
          email: 'darthjee@example.com',
          password: 'my-password',
        });

        expect(eventEmitter.emit).toHaveBeenCalledWith(
          'user.registered',
          expect.objectContaining({
            userId: result.user.id,
            username: 'darthjee',
            email: 'darthjee@example.com',
          }),
        );
      });
    });

    describe('when the username is already taken', () => {
      beforeEach(() => {
        userRepository.findOne.mockResolvedValue({ username: 'darthjee', email: 'other@example.com' });
      });

      it('rejects with a 409 ConflictException carrying USERNAME_TAKEN', async () => {
        const error = await service
          .register({ username: 'darthjee', email: 'darthjee@example.com', password: 'my-password' })
          .catch((caught: unknown) => caught);

        expect(error).toBeInstanceOf(ConflictException);
        expect((error as HttpException).getResponse()).toEqual({
          code: ErrorCodes.USERNAME_TAKEN,
          message: 'username is not available',
        });
      });
    });

    describe('when the email is already taken', () => {
      beforeEach(() => {
        userRepository.findOne.mockResolvedValue({ username: 'someone-else', email: 'darthjee@example.com' });
      });

      it('rejects with a 409 ConflictException carrying EMAIL_TAKEN', async () => {
        const error = await service
          .register({ username: 'darthjee', email: 'darthjee@example.com', password: 'my-password' })
          .catch((caught: unknown) => caught);

        expect(error).toBeInstanceOf(ConflictException);
        expect((error as HttpException).getResponse()).toEqual({
          code: ErrorCodes.EMAIL_TAKEN,
          message: 'email is not available',
        });
      });
    });
  });

  describe('assertAvailableForUpdate', () => {
    describe('when every value is available', () => {
      beforeEach(() => {
        userRepository.findOne.mockResolvedValue(null);
      });

      it('resolves', async () => {
        await expect(service.assertAvailableForUpdate(1, 'free', 'free@example.com')).resolves.toBeUndefined();
      });
    });

    describe.each([
      ['username', 'Username already in use', ErrorCodes.USERNAME_TAKEN, ['taken', undefined]],
      ['email', 'Email already in use', ErrorCodes.EMAIL_TAKEN, [undefined, 'taken@example.com']],
    ] as const)('when the %s is taken by another user', (_field, message, code, [username, email]) => {
      beforeEach(() => {
        userRepository.findOne.mockResolvedValue({ id: 2 });
      });

      it(`rejects with a 409 ConflictException carrying ${code}`, async () => {
        const error = await service.assertAvailableForUpdate(1, username, email).catch((caught: unknown) => caught);

        expect(error).toBeInstanceOf(ConflictException);
        expect((error as HttpException).getStatus()).toBe(409);
        expect((error as HttpException).getResponse()).toEqual({ code, message });
      });
    });
  });
});
