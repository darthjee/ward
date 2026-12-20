import request from 'supertest';
import { UserStatus } from '../../../src/auth/entities/user.entity.js';
import { hashToken } from '../../../src/core/auth/token-hash.js';
import { ErrorCodes } from '../../../src/core/http/error-codes.js';
import { loginAs, useTestApp } from '../../support/auth/auth.controller.e2e.js';
import { expectErrorBody } from '../../support/auth/error-body.js';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe('AuthController (e2e)', () => {
  const ctx = useTestApp();

  describe('login flow', () => {
    it('logs in with valid credentials, returning the user and a refresh token', async () => {
      const response = await loginAs(ctx.app).expect(201);

      expect(response.body).toEqual({
        user: {
          id: expect.any(Number),
          username: 'darthjee',
          email: 'darthjee@example.com',
          isAdmin: false,
        },
        refreshToken: expect.any(String),
      });
    });

    it('rejects an invalid password with 401 UNAUTHORIZED', async () => {
      const response = await loginAs(ctx.app, 'darthjee', 'wrong-password');

      expectErrorBody(response, {
        status: 401,
        code: ErrorCodes.UNAUTHORIZED,
        message: 'Invalid username or password',
      });
    });

    it('rejects an unknown username with the same 401 body as a wrong password', async () => {
      const response = await loginAs(ctx.app, 'nobody', 'wrong-password');

      expectErrorBody(response, {
        status: 401,
        code: ErrorCodes.UNAUTHORIZED,
        message: 'Invalid username or password',
      });
    });

    it('sets the access token as an httpOnly, secure, SameSite=Strict cookie', async () => {
      const response = await loginAs(ctx.app).expect(201);

      const cookie = response.headers['set-cookie'][0];

      expect(cookie).toMatch(/^access_token=/);
      expect(cookie).toMatch(/HttpOnly/);
      expect(cookie).toMatch(/Secure/);
      expect(cookie).toMatch(/SameSite=Strict/);
    });
  });

  describe('login by account status', () => {
    function setStatus(status: UserStatus): void {
      ctx.userRepo.rows[0].status = status;
    }

    it('answers a denied user with a wrong password with the same 401 as an unknown user', async () => {
      setStatus(UserStatus.DENIED);

      const denied = await loginAs(ctx.app, 'darthjee', 'wrong-password');
      const unknown = await loginAs(ctx.app, 'nobody', 'wrong-password');

      expectErrorBody(denied, { status: 401, code: ErrorCodes.UNAUTHORIZED, message: 'Invalid username or password' });
      expect(denied.body.error).toEqual(unknown.body.error);
      expect(denied.body.statusCode).toBe(unknown.body.statusCode);
    });

    it('answers a denied user with the correct password with 403 USER_DENIED and no session', async () => {
      setStatus(UserStatus.DENIED);
      const rowsBefore = ctx.refreshTokenRepo.rows.length;

      const response = await loginAs(ctx.app);

      expectErrorBody(response, {
        status: 403,
        code: ErrorCodes.USER_DENIED,
        message: 'This account has been denied access',
      });
      expect(response.headers['set-cookie']).toBeUndefined();
      expect(response.body).not.toHaveProperty('refreshToken');
      expect(ctx.refreshTokenRepo.rows).toHaveLength(rowsBefore);
    });

    it('logs a pending user in with a session, in the same shape as an approved one', async () => {
      const approved = await loginAs(ctx.app).expect(201);
      setStatus(UserStatus.PENDING);

      const pending = await loginAs(ctx.app).expect(201);

      expect(pending.body).toEqual({ ...approved.body, refreshToken: expect.any(String) });
      expect(pending.body.user).not.toHaveProperty('status');
      expect(pending.headers['set-cookie'][0]).toMatch(/^access_token=/);
      expect(ctx.refreshTokenRepo.rows.some((row) => row.tokenHash === hashToken(pending.body.refreshToken))).toBe(true);
    });
  });

  describe('sessions', () => {
    function sessionUuidOf(refreshToken: string): string | undefined {
      return ctx.refreshTokenRepo.rows.find((row) => row.tokenHash === hashToken(refreshToken))?.sessionUuid;
    }

    it('persists the refresh token with a fresh session', async () => {
      const before = Date.now();
      const response = await loginAs(ctx.app).expect(201);
      const row = ctx.refreshTokenRepo.rows.find((candidate) => candidate.tokenHash === hashToken(response.body.refreshToken));

      expect(row?.sessionUuid).toMatch(UUID_PATTERN);
      expect(row?.startedAt.getTime()).toBeGreaterThanOrEqual(before);
      expect(ctx.refreshTokenRepo.rows.filter((candidate) => candidate.sessionUuid === row?.sessionUuid)).toHaveLength(1);
    });

    it('gives two logins of the same user two different sessions', async () => {
      const first = await loginAs(ctx.app).expect(201);
      const second = await loginAs(ctx.app).expect(201);

      expect(sessionUuidOf(first.body.refreshToken)).toMatch(UUID_PATTERN);
      expect(sessionUuidOf(second.body.refreshToken)).toMatch(UUID_PATTERN);
      expect(sessionUuidOf(first.body.refreshToken)).not.toBe(sessionUuidOf(second.body.refreshToken));
    });
  });

  describe('oversized request body', () => {
    it('answers 413 with the standard body, not a 500', async () => {
      // Nest's default JSON body-parser limit is 100kb.
      const response = await request(ctx.app.getHttpServer())
        .post('/auth/login.json')
        .send({ username: 'darthjee', password: 'x'.repeat(200 * 1024) });

      expectErrorBody(response, { status: 413, code: 'HTTP_413', message: 'Payload Too Large' });
    });
  });

  describe('access-token cookie maxAge', () => {
    it('defaults to 900 seconds (15 minutes) when WARD_ACCESS_TOKEN_TTL_MS is unset', async () => {
      const response = await loginAs(ctx.app).expect(201);

      const cookie = response.headers['set-cookie'][0];

      expect(cookie).toMatch(/Max-Age=900\b/);
    });
  });
});
