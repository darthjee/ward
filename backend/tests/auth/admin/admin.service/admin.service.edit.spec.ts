import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { AdminService } from '../../../../src/auth/admin/admin.service.js';
import { User, UserStatus } from '../../../../src/auth/entities/user.entity.js';
import { UserUpdateService } from '../../../../src/auth/user-update.service.js';
import { AdminServiceDoubles, buildAdminService, createAdminServiceDoubles } from '../../../support/auth/admin-service-setup.js';

describe('AdminService', () => {
  let doubles: AdminServiceDoubles;
  let userRepository: AdminServiceDoubles['userRepository'];
  let authService: AdminServiceDoubles['authService'];
  let userUpdateService: AdminServiceDoubles['userUpdateService'];
  let service: AdminService;

  beforeEach(() => {
    doubles = createAdminServiceDoubles();
    ({ userRepository, authService, userUpdateService } = doubles);
    service = buildAdminService(doubles);
  });

  describe('editUser', () => {
    const user = { id: 1, username: 'darthjee', email: 'darthjee@example.com' } as User;

    describe('when the user exists', () => {
      beforeEach(() => {
        userRepository.findOneBy.mockResolvedValue(user);
      });

      it('applies a username change', async () => {
        const result = await service.editUser(1, { username: 'new-username' });

        expect(result).toBe(user);
        expect(userUpdateService.applyUserUpdate).toHaveBeenCalledWith(user, {
          username: 'new-username',
        });
      });

      it('applies an email change', async () => {
        await service.editUser(1, { email: 'new-email@example.com' });

        expect(userUpdateService.applyUserUpdate).toHaveBeenCalledWith(user, {
          email: 'new-email@example.com',
        });
      });

      it('applies a password change', async () => {
        await service.editUser(1, { newPassword: 'brand-new-password' });

        expect(userUpdateService.applyUserUpdate).toHaveBeenCalledWith(user, {
          newPassword: 'brand-new-password',
        });
      });

      it('checks availability excluding the target user itself', async () => {
        await service.editUser(1, { username: 'new-username', email: 'new-email@example.com' });

        expect(authService.assertAvailableForUpdate).toHaveBeenCalledWith(
          1,
          'new-username',
          'new-email@example.com',
        );
      });

      it('does not treat the value the user already has as a duplicate (self-exclusion)', async () => {
        await service.editUser(1, { username: 'darthjee', email: 'darthjee@example.com' });

        expect(authService.assertAvailableForUpdate).toHaveBeenCalledWith(1, undefined, undefined);
      });

      it('works identically when the target user is the calling admin', async () => {
        const result = await service.editUser(1, { username: 'new-username' });

        expect(result).toBe(user);
      });
    });

    describe('when the new username is already taken by another user', () => {
      beforeEach(() => {
        userRepository.findOneBy.mockResolvedValue(user);
        authService.assertAvailableForUpdate.mockRejectedValue(
          new ConflictException('Username already in use'),
        );
      });

      it('rejects with ConflictException without applying any changes', async () => {
        await expect(
          service.editUser(1, { username: 'taken-username' }),
        ).rejects.toThrow(new ConflictException('Username already in use'));

        expect(userUpdateService.applyUserUpdate).not.toHaveBeenCalled();
      });
    });

    describe('when the new email is already taken by another user', () => {
      beforeEach(() => {
        userRepository.findOneBy.mockResolvedValue(user);
        authService.assertAvailableForUpdate.mockRejectedValue(
          new ConflictException('Email already in use'),
        );
      });

      it('rejects with ConflictException without applying any changes', async () => {
        await expect(
          service.editUser(1, { email: 'taken@example.com' }),
        ).rejects.toThrow(new ConflictException('Email already in use'));

        expect(userUpdateService.applyUserUpdate).not.toHaveBeenCalled();
      });
    });

    describe('when a deny commits between the user load and the persist', () => {
      let storedRow: User;

      beforeEach(() => {
        storedRow = { id: 1, username: 'darthjee', email: 'darthjee@example.com', status: UserStatus.APPROVED } as User;
        // Every read returns a fresh copy of the row (as a real DB read would); right after the
        // edit's first load, a concurrent deny commits on the stored row.
        userRepository.findOneBy.mockImplementationOnce(async () => {
          const loaded = { ...storedRow };
          storedRow.status = UserStatus.DENIED;

          return loaded;
        });
        userRepository.findOneBy.mockImplementation(async () => ({ ...storedRow }));
        userRepository.update.mockImplementation(async (_id, columns) => {
          Object.assign(storedRow, columns);

          return { affected: 1 };
        });

        service = buildAdminService(doubles, { userUpdateService: new UserUpdateService(userRepository as never) });
      });

      it('keeps the user denied while applying the admin edit', async () => {
        const result = await service.editUser(1, { username: 'vader' });

        expect(storedRow).toEqual(expect.objectContaining({ username: 'vader', status: UserStatus.DENIED }));
        expect(result).toEqual(expect.objectContaining({ username: 'vader', status: UserStatus.DENIED }));
      });
    });

    describe('when no username, email, or newPassword is provided', () => {
      it('rejects with BadRequestException without loading the user', async () => {
        await expect(service.editUser(1, {})).rejects.toThrow(BadRequestException);

        expect(userRepository.findOneBy).not.toHaveBeenCalled();
      });
    });

    describe('when the user does not exist', () => {
      beforeEach(() => {
        userRepository.findOneBy.mockResolvedValue(null);
      });

      it('rejects with NotFoundException', async () => {
        await expect(service.editUser(404, { username: 'new-username' })).rejects.toThrow(
          NotFoundException,
        );
      });
    });
  });
});
