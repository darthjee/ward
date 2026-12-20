import request from 'supertest';
import { UserStatus } from '../../../../src/auth/entities/user.entity.js';
import { ErrorCodes } from '../../../../src/core/http/error-codes.js';
import { useAdminReviewApp } from '../../../support/auth/admin-review-e2e.js';
import { loginCookie } from '../../../support/auth/auth.controller.e2e.js';
import { expectErrorBody } from '../../../support/auth/error-body.js';

const NOT_PENDING = { status: 422, code: ErrorCodes.USER_NOT_PENDING, message: 'Only pending users can be approved' };

describe('AdminController review (e2e)', () => {
  const ctx = useAdminReviewApp();
  const { userRow, userId, post } = ctx;

  describe('POST /admin/users/:id/approve.json', () => {
    function approve(username: string): request.Test {
      return post(`/admin/users/${userId(username)}/approve.json`);
    }

    describe('for a pending user', () => {
      let pendingCookie: string;
      let response: request.Response;

      beforeEach(async () => {
        pendingCookie = await loginCookie(ctx.app, 'darth-pending');
        await request(ctx.app.getHttpServer()).get('/protected').set('Cookie', [pendingCookie]).expect(401);

        response = await approve('darth-pending');
      });

      it('answers 200 with the approved user', () => {
        expect(response.status).toBe(200);
        expect(response.body).toEqual({
          user: {
            id: userId('darth-pending'),
            username: 'darth-pending',
            email: 'pending@example.com',
            isAdmin: false,
            createdAt: expect.any(String),
            status: UserStatus.APPROVED,
          },
        });
      });

      it('stores the approved status', () => {
        expect(userRow('darth-pending').status).toBe(UserStatus.APPROVED);
      });

      it('lets the existing access token through the gate', async () => {
        await request(ctx.app.getHttpServer()).get('/protected').set('Cookie', [pendingCookie]).expect(200);
      });
    });

    it.each([
      ['obi-wan', UserStatus.APPROVED],
      ['darth-denied', UserStatus.DENIED],
    ])('answers 422 USER_NOT_PENDING for %s (%s), leaving the status unchanged', async (username, status) => {
      const response = await approve(username);

      expectErrorBody(response, NOT_PENDING);
      expect(userRow(username).status).toBe(status);
    });

    it('answers 404 for an unknown user id', async () => {
      const response = await post('/admin/users/999999/approve.json');

      expectErrorBody(response, { status: 404, code: ErrorCodes.NOT_FOUND, message: 'User not found' });
    });

    it('never overwrites a deny landing between the lookup and the update', async () => {
      const update = ctx.userRepo.update;
      const spy = jest.spyOn(ctx.userRepo, 'update').mockImplementationOnce(async (criteria, partial) => {
        userRow('darth-pending').status = UserStatus.DENIED;

        return update(criteria, partial);
      });

      const response = await approve('darth-pending');

      expect(spy).toHaveBeenCalled();
      expectErrorBody(response, NOT_PENDING);
      expect(userRow('darth-pending').status).toBe(UserStatus.DENIED);
    });
  });
});
