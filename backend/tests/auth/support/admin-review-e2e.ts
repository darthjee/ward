import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { UserStatus } from '../../../src/auth/entities/user.entity.js';
import { loginCookie, registerUser, useTestApp } from '../auth.controller.e2e-test-support.js';

// App, seeding and helpers shared by the `AdminController review (e2e)` specs
// (`admin.controller.review`, `admin.controller.review.approve`, `admin.controller.review.deny`).

type TestAppContext = ReturnType<typeof useTestApp>;

/** A stored user row, as the review specs read it. */
export type ReviewUserRow = { id?: number; status: UserStatus; isAdmin: boolean };

/** The app, its repositories and the review helpers of one spec file, read lazily. */
export interface AdminReviewContext {
  readonly app: INestApplication;
  readonly userRepo: TestAppContext['userRepo'];
  readonly refreshTokenRepo: TestAppContext['refreshTokenRepo'];
  /** The session cookie of the `obi-wan` admin. */
  readonly adminCookie: string;
  /** The id of the `obi-wan` admin. */
  readonly adminId: number;
  userRow(username: string): ReviewUserRow;
  userId(username: string): number;
  post(path: string, body?: object, cookie?: string): request.Test;
  seedUser(username: string, email: string, status: UserStatus): Promise<void>;
}

/**
 * Builds the admin-guarded app before each case, registers and logs in the `obi-wan` admin, and
 * seeds `darth-pending` (pending), `darth-denied` (denied) and `luke-pending` (pending). Call it
 * synchronously inside `describe`.
 * @returns {AdminReviewContext} The app, its repositories and the review helpers.
 */
export function useAdminReviewApp(): AdminReviewContext {
  const ctx = useTestApp({ adminGuard: true, registerDefaultUser: false });

  let adminCookie: string;
  let adminId: number;

  function userRow(username: string): ReviewUserRow {
    return ctx.userRepo.rows.find((row) => row.username === username)!;
  }

  function userId(username: string): number {
    return userRow(username).id as number;
  }

  // The cookie defaults to the admin's, read at call time (it changes in every `beforeEach`).
  function post(path: string, body: object = {}, cookie?: string): request.Test {
    return request(ctx.app.getHttpServer()).post(path).set('Cookie', [cookie ?? adminCookie]).send(body);
  }

  // Seeds a user straight into the in-memory repo (no session), reusing the admin's password
  // digest (`my-password`) so the user can still log in, without one bcrypt hash per user.
  async function seedUser(username: string, email: string, status: UserStatus): Promise<void> {
    const { passwordDigest } = ctx.userRepo.rows.find((row) => row.username === 'obi-wan')!;

    await ctx.userRepo.save(ctx.userRepo.create({ username, email, passwordDigest, isAdmin: false, status }));
  }

  beforeEach(async () => {
    await registerUser(ctx.app, { username: 'obi-wan', email: 'obi-wan@example.com' });
    userRow('obi-wan').isAdmin = true;
    adminId = userId('obi-wan');
    adminCookie = await loginCookie(ctx.app, 'obi-wan');

    await seedUser('darth-pending', 'pending@example.com', UserStatus.PENDING);
    await seedUser('darth-denied', 'denied@example.com', UserStatus.DENIED);
    await seedUser('luke-pending', 'luke@example.com', UserStatus.PENDING);
  });

  return {
    get app() {
      return ctx.app;
    },
    get userRepo() {
      return ctx.userRepo;
    },
    get refreshTokenRepo() {
      return ctx.refreshTokenRepo;
    },
    get adminCookie() {
      return adminCookie;
    },
    get adminId() {
      return adminId;
    },
    userRow,
    userId,
    post,
    seedUser,
  };
}
