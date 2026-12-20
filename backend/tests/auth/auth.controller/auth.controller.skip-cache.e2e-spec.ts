import request from 'supertest';
import { UserStatus } from '../../../src/auth/entities/user.entity.js';
import { loginAs, registerUser, useTestApp } from '../../support/auth/auth.controller.e2e.js';

describe('AuthController (e2e)', () => {
  const ctx = useTestApp();

  describe('cache headers (CacheClass.Never)', () => {
    it('is set on the login response, so Tent never caches it across users', async () => {
      const response = await loginAs(ctx.app).expect(201);

      expect(response.headers['x-skip-cache']).toBe('true');
      expect(response.headers['cache-control']).toBe('no-store');
      expect(response.headers['x-cache-invalidate']).toBeUndefined();
    });

    it('is set on the register response', async () => {
      const response = await registerUser(ctx.app, {
        username: 'obi-wan',
        email: 'obi-wan@example.com',
        password: 'another-password',
      }).expect(201);

      expect(response.headers['x-skip-cache']).toBe('true');
      expect(response.headers['cache-control']).toBe('no-store');
      expect(response.headers['x-cache-invalidate']).toBeUndefined();
    });

    it('is set on the refresh response', async () => {
      const login = await loginAs(ctx.app);

      const response = await request(ctx.app.getHttpServer())
        .post('/auth/refresh.json')
        .send({ refreshToken: login.body.refreshToken })
        .expect(201);

      expect(response.headers['x-skip-cache']).toBe('true');
      expect(response.headers['cache-control']).toBe('no-store');
    });

    it.each([UserStatus.APPROVED, UserStatus.PENDING, UserStatus.DENIED])(
      'is set on the status response of a %s user, whose answer depends on the status',
      async (status) => {
        const login = await loginAs(ctx.app).expect(201);
        ctx.userRepo.rows[0].status = status;

        const response = await request(ctx.app.getHttpServer())
          .post('/auth/status.json')
          .send({ refreshToken: login.body.refreshToken })
          .expect(201);

        expect(response.headers['x-skip-cache']).toBe('true');
        expect(response.headers['cache-control']).toBe('no-store');
      },
    );

    it('is set on the anonymous status response', async () => {
      const response = await request(ctx.app.getHttpServer())
        .post('/auth/status.json')
        .send({ refreshToken: 'not-a-real-token' })
        .expect(201);

      expect(response.headers['x-skip-cache']).toBe('true');
      expect(response.headers['cache-control']).toBe('no-store');
    });

    it('is set on the logout response', async () => {
      const login = await loginAs(ctx.app);

      const response = await request(ctx.app.getHttpServer())
        .delete('/auth/logoff.json')
        .send({ refreshToken: login.body.refreshToken })
        .expect(204);

      expect(response.headers['x-skip-cache']).toBe('true');
      expect(response.headers['cache-control']).toBe('no-store');
    });
  });
});
