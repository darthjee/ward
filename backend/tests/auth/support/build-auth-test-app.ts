import { INestApplication, Type, ValidationPipe } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { JwtModule } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import {
  createInMemoryOrganizationRepos,
  type InMemoryMembershipRepo,
  type InMemoryOrganizationRepo,
} from './in-memory-organization-repos.js';
import { createInMemoryRepo } from './in-memory-repo.js';
import { InMemorySessionLookup } from './in-memory-session-lookup.js';
import { AdminGuard } from '../../../src/core/auth/admin.guard.js';
import { JwtGuard } from '../../../src/core/auth/jwt.guard.js';
import { OriginGuard } from '../../../src/core/auth/origin.guard.js';
import { SESSION_LOOKUP } from '../../../src/core/auth/session-lookup.js';
import { CacheInvalidationInterceptor } from '../../../src/core/cache/cache-invalidation.interceptor.js';
import { CachePolicyInterceptor } from '../../../src/core/cache/cache-policy.interceptor.js';
import { HttpExceptionFilter } from '../../../src/core/http/http-exception.filter.js';
import { LoggingModule } from '../../../src/core/logging/logging.module.js';
import { OwnerContextGuard } from '../../../src/core/owner/owner-context.guard.js';
import { AuthModule } from '../../../src/auth/auth.module.js';
import { AccountEditLockout } from '../../../src/auth/entities/account-edit-lockout.entity.js';
import { AuthorizationRequest } from '../../../src/auth/entities/authorization-request.entity.js';
import { OrganizationMembership } from '../../../src/auth/entities/organization-membership.entity.js';
import { Organization } from '../../../src/auth/entities/organization.entity.js';
import { PasswordResetToken } from '../../../src/auth/entities/password-reset-token.entity.js';
import { RefreshToken } from '../../../src/auth/entities/refresh-token.entity.js';
import { User } from '../../../src/auth/entities/user.entity.js';

export interface BuildAuthTestAppOptions {
  adminGuard?: boolean;
  ownerContextGuard?: boolean;
  registerDefaultUser?: boolean;
  configOverrides?: Record<string, string>;
  controllers?: Type<unknown>[];
}

export interface BuildAuthTestAppResult {
  app: INestApplication;
  userRepo: ReturnType<typeof createInMemoryRepo<User>>;
  refreshTokenRepo: ReturnType<typeof createInMemoryRepo<RefreshToken>>;
  passwordResetTokenRepo: ReturnType<typeof createInMemoryRepo<PasswordResetToken>>;
  authorizationRequestRepo: ReturnType<typeof createInMemoryRepo<AuthorizationRequest>>;
  accountEditLockoutRepo: ReturnType<typeof createInMemoryRepo<AccountEditLockout>>;
  organizationRepo: InMemoryOrganizationRepo;
  membershipRepo: InMemoryMembershipRepo;
}

// Builds a fresh app instance wired the same way across every auth e2e spec
// file: registers `ConfigModule`, `EventEmitterModule`, `JwtModule`,
// `LoggingModule`, `AuthModule`, the `APP_GUARD`/`OriginGuard` provider (first,
// as in `AppModule`, so CSRF rejections answer `403` before authentication),
// the `APP_GUARD`/`JwtGuard` provider, and the
// `APP_INTERCEPTOR`/`CachePolicyInterceptor` provider (so `@CachePolicy()`-annotated
// routes still get `X-Cache-Allow`/`X-Skip-Cache`/`Cache-Control` set, as under the real `AppModule`),
// the `APP_INTERCEPTOR`/`CacheInvalidationInterceptor` provider (so writes emit
// `X-Cache-Invalidate`, as under the real `AppModule`),
// and the `APP_FILTER`/`HttpExceptionFilter` provider (so error responses use
// the standard error body, as under the real `AppModule`);
// overrides the `User`, `RefreshToken`, `PasswordResetToken`,
// `AuthorizationRequest`, and `AccountEditLockout` repository tokens with fresh
// `createInMemoryRepo()` instances, and the `Organization`/`OrganizationMembership`
// tokens with `createInMemoryOrganizationRepos()` (sharing a fake transaction manager); overrides `SESSION_LOOKUP` with an
// `InMemorySessionLookup` over the user/refresh-token repos' live rows (the
// real `SessionService` join cannot run on the in-memory repos), so
// `JwtGuard`'s session gate sees logouts, revocations and row edits made by
// the spec; and registers the `darthjee` test user via
// `POST /auth/register.json`.
//
// Options (defaults preserve the behavior described above):
// - `adminGuard: true` also registers the `APP_GUARD`/`AdminGuard` provider,
//   after `JwtGuard` (order matters: `JwtGuard` must run first so
//   `AdminGuard` sees the authenticated user).
// - `ownerContextGuard: true` also registers the `APP_GUARD`/`OwnerContextGuard`
//   provider, last (after `JwtGuard`/`AdminGuard`, as in `AppModule`), backed by
//   the real `OrganizationService` over the in-memory organization repos.
// - `registerDefaultUser: false` skips registering the `darthjee` user, for
//   specs that register their own users.
// - `configOverrides` (non-empty) overrides `ConfigService` with a plain
//   `{ get }` stub reading from it — used by the rate-limiting/abuse-hardening
//   tests to exercise non-default limits without env-var plumbing (every real
//   consumer only ever calls `.get(key)`). When empty, the real `ConfigService`
//   is kept.
// - `controllers` registers extra (throwaway) controllers on the test module.
export async function buildAuthTestApp({
  adminGuard = false,
  ownerContextGuard = false,
  registerDefaultUser = true,
  configOverrides = {},
  controllers = [],
}: BuildAuthTestAppOptions = {}): Promise<BuildAuthTestAppResult> {
  const userRepo = createInMemoryRepo<User>();
  const refreshTokenRepo = createInMemoryRepo<RefreshToken>();
  const passwordResetTokenRepo = createInMemoryRepo<PasswordResetToken>();
  const authorizationRequestRepo = createInMemoryRepo<AuthorizationRequest>();
  const accountEditLockoutRepo = createInMemoryRepo<AccountEditLockout>();
  const { organizationRepo, membershipRepo } = createInMemoryOrganizationRepos();

  const moduleBuilder = Test.createTestingModule({
    imports: [
      ConfigModule.forRoot({ isGlobal: true }),
      EventEmitterModule.forRoot(),
      JwtModule.register({ global: true, secret: 'test-secret', signOptions: { expiresIn: '15m' } }),
      LoggingModule,
      AuthModule,
    ],
    controllers,
    providers: [
      { provide: APP_GUARD, useClass: OriginGuard },
      { provide: APP_GUARD, useClass: JwtGuard },
      ...(adminGuard ? [{ provide: APP_GUARD, useClass: AdminGuard }] : []),
      ...(ownerContextGuard ? [{ provide: APP_GUARD, useClass: OwnerContextGuard }] : []),
      { provide: APP_INTERCEPTOR, useClass: CachePolicyInterceptor },
      { provide: APP_INTERCEPTOR, useClass: CacheInvalidationInterceptor },
      { provide: APP_FILTER, useClass: HttpExceptionFilter },
    ],
  })
    .overrideProvider(getRepositoryToken(User))
    .useValue(userRepo)
    .overrideProvider(getRepositoryToken(RefreshToken))
    .useValue(refreshTokenRepo)
    .overrideProvider(getRepositoryToken(PasswordResetToken))
    .useValue(passwordResetTokenRepo)
    .overrideProvider(getRepositoryToken(AuthorizationRequest))
    .useValue(authorizationRequestRepo)
    .overrideProvider(getRepositoryToken(AccountEditLockout))
    .useValue(accountEditLockoutRepo)
    .overrideProvider(getRepositoryToken(Organization))
    .useValue(organizationRepo)
    .overrideProvider(getRepositoryToken(OrganizationMembership))
    .useValue(membershipRepo)
    .overrideProvider(SESSION_LOOKUP)
    .useValue(new InMemorySessionLookup(userRepo.rows, refreshTokenRepo.rows));

  if (Object.keys(configOverrides).length > 0) {
    moduleBuilder.overrideProvider(ConfigService).useValue({ get: (key: string) => configOverrides[key] });
  }

  const moduleRef = await moduleBuilder.compile();

  const app = moduleRef.createNestApplication();
  app.use(cookieParser());
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  await app.init();

  if (registerDefaultUser) {
    await request(app.getHttpServer())
      .post('/auth/register.json')
      .send({ username: 'darthjee', email: 'darthjee@example.com', password: 'my-password' });
  }

  return {
    app,
    userRepo,
    refreshTokenRepo,
    passwordResetTokenRepo,
    authorizationRequestRepo,
    accountEditLockoutRepo,
    organizationRepo,
    membershipRepo,
  };
}
