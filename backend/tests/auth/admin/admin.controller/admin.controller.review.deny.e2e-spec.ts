import request from 'supertest';
import { RevokedReason } from '../../../../src/auth/entities/refresh-token.entity.js';
import { UserStatus } from '../../../../src/auth/entities/user.entity.js';
import { TokenService } from '../../../../src/auth/sessions/token.service.js';
import { ErrorCodes } from '../../../../src/core/http/error-codes.js';
import { useAdminReviewApp } from '../../../support/auth/admin-review-e2e.js';
import { loginCookie } from '../../../support/auth/auth.controller.e2e.js';
import { expectErrorBody } from '../../../support/auth/error-body.js';

const GATE_401 = { status: 401, code: ErrorCodes.UNAUTHORIZED, message: 'Invalid or expired access token' };

describe('AdminController review (e2e)', () => {
  const ctx = useAdminReviewApp();
  const { userRow, userId, post, seedUser } = ctx;

  describe('POST /admin/users/:id/deny.json', () => {
    function deny(username: string): request.Test {
      return post(`/admin/users/${userId(username)}/deny.json`);
    }

    function getProtected(cookie: string): request.Test {
      return request(ctx.app.getHttpServer()).get('/protected').set('Cookie', [cookie]);
    }

    function tokenRowsOf(username: string): { revokedAt: Date | null; revokedReason: string | null }[] {
      return ctx.refreshTokenRepo.rows.filter((row) => row.userId === userId(username));
    }

    // Logs `username` in twice (two sessions), then logs the second session out, so the user has
    // one active refresh token and one already revoked with `logout`.
    async function loginTwiceAndLogoutOnce(username: string): Promise<string> {
      const first = await request(ctx.app.getHttpServer())
        .post('/auth/login.json').send({ username, password: 'my-password' }).expect(201);
      const second = await request(ctx.app.getHttpServer())
        .post('/auth/login.json').send({ username, password: 'my-password' }).expect(201);

      await request(ctx.app.getHttpServer())
        .delete('/auth/logoff.json').send({ refreshToken: second.body.refreshToken }).expect(204);

      return first.body.refreshToken;
    }

    // The first login was active (→ `admin_denied`); the logged-out session keeps its `logout` reason.
    function expectRevokedForDeny(username: string): void {
      expect(tokenRowsOf(username).map((row) => row.revokedReason).sort()).toEqual(
        [RevokedReason.ADMIN_DENIED, RevokedReason.LOGOUT],
      );
    }

    beforeEach(async () => {
      await seedUser('leia', 'leia@example.com', UserStatus.APPROVED);
    });

    describe.each([
      ['darth-pending', UserStatus.PENDING],
      ['leia', UserStatus.APPROVED],
    ])('for %s (%s)', (username, _status) => {
      let response: request.Response;

      beforeEach(async () => {
        await loginTwiceAndLogoutOnce(username);
        response = await deny(username);
      });

      it('answers 200 with the denied user', () => {
        expect(response.status).toBe(200);
        expect(response.body).toEqual({
          user: expect.objectContaining({ id: userId(username), username, status: UserStatus.DENIED }),
        });
        expect(userRow(username).status).toBe(UserStatus.DENIED);
      });

      it('revokes every active token with admin_denied, keeping already-revoked reasons', () => {
        expect(tokenRowsOf(username).every((row) => row.revokedAt)).toBe(true);
        expectRevokedForDeny(username);
      });
    });

    it('answers 200 for an already denied user, revoking a still-active token', async () => {
      userRow('darth-denied').status = UserStatus.APPROVED;
      await loginTwiceAndLogoutOnce('darth-denied');
      userRow('darth-denied').status = UserStatus.DENIED;

      const response = await deny('darth-denied').expect(200);

      expect(response.body.user.status).toBe(UserStatus.DENIED);
      expectRevokedForDeny('darth-denied');
    });

    it('answers 422 CANNOT_DENY_SELF for the caller, changing nothing', async () => {
      const response = await deny('obi-wan');

      expectErrorBody(response, { status: 422, code: ErrorCodes.CANNOT_DENY_SELF, message: 'You cannot deny your own account' });
      expect(userRow('obi-wan').status).toBe(UserStatus.APPROVED);
      expect(tokenRowsOf('obi-wan').every((row) => row.revokedAt === null)).toBe(true);
      await post('/admin/users/search.json').expect(201);
    });

    it('lets an admin deny another admin', async () => {
      userRow('leia').isAdmin = true;

      const response = await deny('leia').expect(200);

      expect(response.body.user).toEqual(expect.objectContaining({ isAdmin: true, status: UserStatus.DENIED }));
    });

    it('answers 404 for an unknown user id', async () => {
      const response = await post('/admin/users/999999/deny.json');

      expectErrorBody(response, { status: 404, code: ErrorCodes.NOT_FOUND, message: 'User not found' });
    });

    it("blocks the denied user's access token on the next request", async () => {
      const cookie = await loginCookie(ctx.app, 'leia');
      await getProtected(cookie).expect(200);

      await deny('leia').expect(200);

      expectErrorBody(await getProtected(cookie), GATE_401);
    });

    it('still blocks the access token when the bulk revoke fails after the status update', async () => {
      const cookie = await loginCookie(ctx.app, 'leia');
      jest.spyOn(ctx.app.get(TokenService), 'revokeUserTokens').mockRejectedValueOnce(new Error('revoke failed'));

      const response = await deny('leia');

      expect(response.status).toBe(500);
      expect(userRow('leia').status).toBe(UserStatus.DENIED);
      expect(tokenRowsOf('leia').every((row) => row.revokedAt === null)).toBe(true);
      expectErrorBody(await getProtected(cookie), GATE_401);
    });

    it('answers a later refresh with a revoked token with a plain 401, without replay detection', async () => {
      const refreshToken = await loginTwiceAndLogoutOnce('leia');
      await deny('leia').expect(200);

      await request(ctx.app.getHttpServer()).post('/auth/refresh.json').send({ refreshToken }).expect(401);

      expectRevokedForDeny('leia');
    });
  });
});
