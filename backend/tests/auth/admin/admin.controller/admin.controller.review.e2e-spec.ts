import request from 'supertest';
import { UserStatus } from '../../../../src/auth/entities/user.entity.js';
import { useAdminReviewApp } from '../../../support/auth/admin-review-e2e.js';
import { loginCookie } from '../../../support/auth/auth.controller.e2e.js';
import { expectValidationErrorBody } from '../../../support/auth/error-body.js';

describe('AdminController review (e2e)', () => {
  const ctx = useAdminReviewApp();
  const { userRow, userId, post, seedUser } = ctx;

  describe('POST /admin/users/search.json', () => {
    function usernames(response: request.Response): string[] {
      return response.body.users.map((user: { username: string }) => user.username).sort();
    }

    it.each([
      [UserStatus.PENDING, ['darth-pending', 'luke-pending']],
      [UserStatus.APPROVED, ['obi-wan']],
      [UserStatus.DENIED, ['darth-denied']],
    ])('filters by status %s', async (status, expected) => {
      const response = await post('/admin/users/search.json', { status }).expect(201);

      expect(usernames(response)).toEqual(expected);
    });

    it('ANDs q with status', async () => {
      const response = await post('/admin/users/search.json', { q: 'darth', status: UserStatus.PENDING })
        .expect(201);

      expect(usernames(response)).toEqual(['darth-pending']);
    });

    it('returns users of every status when status is omitted', async () => {
      const response = await post('/admin/users/search.json', {}).expect(201);

      expect(usernames(response)).toEqual(['darth-denied', 'darth-pending', 'luke-pending', 'obi-wan']);
    });

    it('rejects an unknown status with 400 VALIDATION_FAILED', async () => {
      const response = await post('/admin/users/search.json', { status: 'bogus' });

      expectValidationErrorBody(response);
    });

    describe('the response', () => {
      let response: request.Response;

      beforeEach(async () => {
        response = await post('/admin/users/search.json', {}).expect(201);
      });

      it('carries the calling admin id as currentUserId', () => {
        expect(response.body.currentUserId).toBe(ctx.adminId);
      });

      it('carries the status of every item', () => {
        expect(response.body.users).toEqual(
          expect.arrayContaining([
            {
              id: userId('darth-pending'),
              username: 'darth-pending',
              email: 'pending@example.com',
              isAdmin: false,
              createdAt: expect.any(String),
              status: UserStatus.PENDING,
            },
            expect.objectContaining({ username: 'darth-denied', status: UserStatus.DENIED }),
            expect.objectContaining({ username: 'obi-wan', status: UserStatus.APPROVED }),
          ]),
        );
      });
    });
  });

  describe('POST /admin/users/:id/edit.json', () => {
    it('carries the status of the edited user', async () => {
      const response = await post(`/admin/users/${userId('darth-denied')}/edit.json`, { username: 'vader' })
        .expect(201);

      expect(response.body.user).toEqual(expect.objectContaining({ username: 'vader', status: UserStatus.DENIED }));
    });
  });

  describe('access control', () => {
    const routes = ['approve.json', 'deny.json'];

    it.each(routes)('rejects an anonymous %s with 401', async (route) => {
      await request(ctx.app.getHttpServer()).post(`/admin/users/${userId('darth-pending')}/${route}`).expect(401);
    });

    it.each(routes)('rejects a non-admin %s with 403, changing nothing', async (route) => {
      await seedUser('han', 'han@example.com', UserStatus.APPROVED);
      const cookie = await loginCookie(ctx.app, 'han');

      await post(`/admin/users/${userId('darth-pending')}/${route}`, {}, cookie).expect(403);
      expect(userRow('darth-pending').status).toBe(UserStatus.PENDING);
    });
  });
});
