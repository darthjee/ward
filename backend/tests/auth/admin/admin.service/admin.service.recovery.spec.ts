import { NotFoundException } from '@nestjs/common';
import { AdminService } from '../../../../src/auth/admin/admin.service.js';
import { User } from '../../../../src/auth/entities/user.entity.js';
import { AdminServiceDoubles, buildAdminService, createAdminServiceDoubles } from '../../../support/auth/admin-service-setup.js';

describe('AdminService', () => {
  let userRepository: AdminServiceDoubles['userRepository'];
  let passwordResetService: AdminServiceDoubles['passwordResetService'];
  let mailService: AdminServiceDoubles['mailService'];
  let service: AdminService;

  beforeEach(() => {
    const doubles = createAdminServiceDoubles();
    ({ userRepository, passwordResetService, mailService } = doubles);
    service = buildAdminService(doubles);
  });

  describe('generateRecoveryLink', () => {
    const user = { id: 1, username: 'darthjee', email: 'darthjee@example.com' } as User;

    describe('when the user exists', () => {
      beforeEach(() => {
        userRepository.findOneBy.mockResolvedValue(user);
        passwordResetService.issueToken.mockResolvedValue({
          token: 'plaintext-token',
          resetUrl: 'http://localhost:3000/#/recover-password?token=plaintext-token',
        });
      });

      it('mints a token for that user and returns its resetUrl', async () => {
        await expect(service.generateRecoveryLink(1)).resolves.toEqual({
          resetUrl: 'http://localhost:3000/#/recover-password?token=plaintext-token',
        });
        expect(passwordResetService.issueToken).toHaveBeenCalledWith(user);
      });
    });

    describe('when the user does not exist', () => {
      beforeEach(() => {
        userRepository.findOneBy.mockResolvedValue(null);
      });

      it('rejects with NotFoundException', async () => {
        await expect(service.generateRecoveryLink(404)).rejects.toThrow(NotFoundException);
        expect(passwordResetService.issueToken).not.toHaveBeenCalled();
      });
    });
  });

  describe('sendRecoveryEmail', () => {
    const user = { id: 1, username: 'darthjee', email: 'darthjee@example.com' } as User;

    describe('when the user does not exist', () => {
      beforeEach(() => {
        userRepository.findOneBy.mockResolvedValue(null);
      });

      it('rejects with NotFoundException without minting a token', async () => {
        await expect(service.sendRecoveryEmail(404)).rejects.toThrow(NotFoundException);
        expect(passwordResetService.issueToken).not.toHaveBeenCalled();
      });
    });

    describe('when the user exists', () => {
      beforeEach(() => {
        userRepository.findOneBy.mockResolvedValue(user);
        passwordResetService.issueToken.mockResolvedValue({
          token: 'plaintext-token',
          resetUrl: 'http://localhost:3000/#/recover-password?token=plaintext-token',
        });
      });

      describe('and the mail transport accepts the message', () => {
        beforeEach(() => {
          mailService.sendEmailTemplate.mockResolvedValue({ status: 'sent', messageId: 'abc' });
        });

        it('resolves with sent: true', async () => {
          await expect(service.sendRecoveryEmail(1)).resolves.toEqual({ sent: true });
        });

        it('sends to the user email with the recovery email content', async () => {
          await service.sendRecoveryEmail(1);

          expect(mailService.sendEmailTemplate).toHaveBeenCalledWith({
            to: 'darthjee@example.com',
            template: 'password-recovery',
            variables: {
              resetUrl: expect.stringContaining(
                'http://localhost:3000/#/recover-password?token=plaintext-token',
              ),
            },
          });
        });
      });

      describe('and email is disabled (skipped)', () => {
        beforeEach(() => {
          mailService.sendEmailTemplate.mockResolvedValue({ status: 'skipped' });
        });

        it('resolves with sent: false', async () => {
          await expect(service.sendRecoveryEmail(1)).resolves.toEqual({ sent: false });
        });
      });

      describe('and the mail transport throws', () => {
        beforeEach(() => {
          mailService.sendEmailTemplate.mockRejectedValue(new Error('smtp exploded'));
        });

        it('resolves with sent: false rather than propagating the error', async () => {
          await expect(service.sendRecoveryEmail(1)).resolves.toEqual({ sent: false });
        });
      });
    });
  });
});
