import { NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import { ILike } from 'typeorm';
import { AdminService, CANNOT_DENY_SELF_MESSAGE, USER_NOT_PENDING_MESSAGE } from '../../../../src/auth/admin/admin.service.js';
import { RevokedReason } from '../../../../src/auth/entities/refresh-token.entity.js';
import { User, UserStatus } from '../../../../src/auth/entities/user.entity.js';
import { ErrorCodes } from '../../../../src/core/http/error-codes.js';
import { AdminServiceDoubles, buildAdminService, createAdminServiceDoubles } from '../../../support/auth/admin-service-setup.js';

describe('AdminService', () => {
  let userRepository: AdminServiceDoubles['userRepository'];
  let tokenService: AdminServiceDoubles['tokenService'];
  let service: AdminService;

  beforeEach(() => {
    const doubles = createAdminServiceDoubles();
    ({ userRepository, tokenService } = doubles);
    service = buildAdminService(doubles);
  });

  describe('searchUsers', () => {
    describe('when no query is given', () => {
      it('returns every user', async () => {
        const users = [{ id: 1 } as User, { id: 2 } as User];
        userRepository.find.mockResolvedValue(users);

        await expect(service.searchUsers()).resolves.toBe(users);
        expect(userRepository.find).toHaveBeenCalledWith();
      });
    });

    describe('when a query is given', () => {
      it('matches case-insensitively against username or email', async () => {
        const users = [{ id: 1, username: 'darthjee' } as User];
        userRepository.find.mockResolvedValue(users);

        const result = await service.searchUsers('darth');

        expect(result).toBe(users);
        expect(userRepository.find).toHaveBeenCalledWith({
          where: [{ username: ILike('%darth%') }, { email: ILike('%darth%') }],
        });
      });
    });

    describe.each(Object.values(UserStatus))('when only status %s is given', (status) => {
      it('filters by that status alone', async () => {
        const users = [{ id: 1, status } as User];
        userRepository.find.mockResolvedValue(users);

        await expect(service.searchUsers(undefined, status)).resolves.toBe(users);
        expect(userRepository.find).toHaveBeenCalledWith({ where: { status } });
      });
    });

    describe('when both a query and a status are given', () => {
      it('ANDs the status into both ILike branches', async () => {
        userRepository.find.mockResolvedValue([]);

        await service.searchUsers('darth', UserStatus.PENDING);

        expect(userRepository.find).toHaveBeenCalledWith({
          where: [
            { username: ILike('%darth%'), status: UserStatus.PENDING },
            { email: ILike('%darth%'), status: UserStatus.PENDING },
          ],
        });
      });
    });
  });

  describe('approveUser', () => {
    const pending = { id: 3, username: 'padawan', status: UserStatus.PENDING } as User;
    const approved = { ...pending, status: UserStatus.APPROVED } as User;

    describe('when the user does not exist', () => {
      beforeEach(() => {
        userRepository.findOneBy.mockResolvedValue(null);
      });

      it('rejects with NotFoundException without updating anything', async () => {
        await expect(service.approveUser(404)).rejects.toThrow(new NotFoundException('User not found'));
        expect(userRepository.update).not.toHaveBeenCalled();
      });
    });

    describe('when the user is pending', () => {
      beforeEach(() => {
        userRepository.findOneBy.mockResolvedValueOnce(pending).mockResolvedValueOnce(approved);
        userRepository.update.mockResolvedValue({ affected: 1 });
      });

      it('approves through a conditional update on the pending status', async () => {
        await service.approveUser(3);

        expect(userRepository.update).toHaveBeenCalledWith(
          { id: 3, status: UserStatus.PENDING },
          { status: UserStatus.APPROVED },
        );
      });

      it('returns the re-read row', async () => {
        await expect(service.approveUser(3)).resolves.toBe(approved);
        expect(userRepository.findOneBy).toHaveBeenCalledTimes(2);
      });
    });

    describe.each([
      ['approved', UserStatus.APPROVED],
      ['denied', UserStatus.DENIED],
      ['pending but concurrently denied', UserStatus.PENDING],
    ])('when the user is %s (the conditional update affects no row)', (_label, status) => {
      beforeEach(() => {
        userRepository.findOneBy.mockResolvedValue({ ...pending, status });
        userRepository.update.mockResolvedValue({ affected: 0 });
      });

      it('rejects with 422 USER_NOT_PENDING', async () => {
        const error = await service.approveUser(3).catch((caught: unknown) => caught);

        expect(error).toBeInstanceOf(UnprocessableEntityException);
        expect((error as UnprocessableEntityException).getResponse()).toEqual({
          code: ErrorCodes.USER_NOT_PENDING,
          message: USER_NOT_PENDING_MESSAGE,
        });
      });
    });
  });

  describe('denyUser', () => {
    const callerId = 1;
    const target = { id: 3, username: 'padawan', isAdmin: false, status: UserStatus.APPROVED } as User;

    describe('when the user does not exist', () => {
      beforeEach(() => {
        userRepository.findOneBy.mockResolvedValue(null);
      });

      it('rejects with NotFoundException without writing anything', async () => {
        await expect(service.denyUser(404, callerId)).rejects.toThrow(new NotFoundException('User not found'));
        expect(userRepository.update).not.toHaveBeenCalled();
        expect(tokenService.revokeUserTokens).not.toHaveBeenCalled();
      });
    });

    describe('when the user is the caller', () => {
      beforeEach(() => {
        userRepository.findOneBy.mockResolvedValue({ ...target, id: callerId, isAdmin: true });
      });

      it('rejects with 422 CANNOT_DENY_SELF without writing anything', async () => {
        const error = await service.denyUser(callerId, callerId).catch((caught: unknown) => caught);

        expect(error).toBeInstanceOf(UnprocessableEntityException);
        expect((error as UnprocessableEntityException).getResponse()).toEqual({
          code: ErrorCodes.CANNOT_DENY_SELF,
          message: CANNOT_DENY_SELF_MESSAGE,
        });
        expect(userRepository.update).not.toHaveBeenCalled();
        expect(tokenService.revokeUserTokens).not.toHaveBeenCalled();
      });
    });

    describe.each([
      ['pending', { status: UserStatus.PENDING }],
      ['approved', { status: UserStatus.APPROVED }],
      ['already denied', { status: UserStatus.DENIED }],
      ['another admin', { isAdmin: true }],
    ])('when the user is %s', (_label, attrs) => {
      const denied = { ...target, ...attrs, status: UserStatus.DENIED } as User;

      beforeEach(() => {
        userRepository.findOneBy.mockResolvedValueOnce({ ...target, ...attrs }).mockResolvedValueOnce(denied);
        userRepository.update.mockResolvedValue({ affected: 1 });
      });

      it('sets the status to denied, then revokes every active token with admin_denied', async () => {
        await service.denyUser(3, callerId);

        expect(userRepository.update).toHaveBeenCalledWith({ id: 3 }, { status: UserStatus.DENIED });
        expect(tokenService.revokeUserTokens).toHaveBeenCalledWith(3, RevokedReason.ADMIN_DENIED);
        expect(userRepository.update.mock.invocationCallOrder[0]).toBeLessThan(
          tokenService.revokeUserTokens.mock.invocationCallOrder[0],
        );
      });

      it('returns the re-read row', async () => {
        await expect(service.denyUser(3, callerId)).resolves.toBe(denied);
      });
    });

    describe('when the bulk revoke fails', () => {
      beforeEach(() => {
        userRepository.findOneBy.mockResolvedValue(target);
        userRepository.update.mockResolvedValue({ affected: 1 });
        tokenService.revokeUserTokens.mockRejectedValue(new Error('revoke failed'));
      });

      it('rejects after the status update has been written', async () => {
        await expect(service.denyUser(3, callerId)).rejects.toThrow('revoke failed');
        expect(userRepository.update).toHaveBeenCalledWith({ id: 3 }, { status: UserStatus.DENIED });
      });
    });
  });
});
