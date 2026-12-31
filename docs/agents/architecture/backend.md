# Architecture — Backend

NestJS + TypeORM + MySQL. See [Modular Pattern](./modular-pattern.md) for the cross-cutting rules (module classification,
lazy loading, inter-module communication, database strategy) any module — this one or a future
one — must follow. See `docs/agents/modules/auth.md` for the Auth module itself.

## Stack

- NestJS (Express platform adapter) + TypeScript, strict mode, ES Modules
  (`"module": "NodeNext"`, `.js` extensions required on every relative import path, per
  Node's ESM resolution rules)
- TypeORM (entity/repository ORM + CLI migrations) + MySQL 9.3 (the `mysql:9.3.0` image used in
  dev, tests and CI), connection pool capped at
  `poolSize: 5` (per ward's precedent and the issue's performance considerations)
- Jest + `@swc/jest` (transform) + `supertest` (e2e HTTP assertions) + `@nestjs/testing`
- ESLint (flat config, `typescript-eslint` + the same `complexity`/`jsdoc`/`import`/
  `sort-class-members` plugins used project-wide)
- Yarn (package manager)

## Layout

```
backend/src/
├── main.ts                    # boots the app: cookie-parser, global ValidationPipe, PORT
├── app.module.ts              # root module: ConfigModule, TypeOrmModule, JwtModule (global),
│                               #   EventEmitterModule, AuthModule, core providers, global
│                               #   OriginGuard + JwtGuard + AdminGuard, HttpExceptionFilter
├── core/                      # Core layer — always resident, independent of any feature module
│   ├── auth/                  #   guards + decorators + session/token ports: origin.guard.ts (CSRF),
│   │                          #   jwt.guard.ts, admin.guard.ts, public/admin-only/current-user decorators,
│   │                          #   access-token-payload.ts, session-lookup.ts, lockout-state.ts, token-hash.ts
│   ├── owner/                 #   owner context: owner-context(.guard).ts, @OwnerScopedController(),
│   │                          #   @CurrentOwner(), @MinOrgRole(), org-role.ts, organization-membership-lookup.ts
│   ├── cache/                 #   cache-class.ts, @CachePolicy / @CacheInvalidation decorators + interceptors,
│   │                          #   cache-token.service.ts (HMAC cache tokens for Tent keying)
│   ├── logging/               #   logger.service.ts, logging.module.ts, request-context middleware/service
│   ├── http/                  #   http-exception.filter.ts, error-codes.ts, locked.exception.ts, client-request.ts
│   ├── validation/            #   strict-validation.pipe.ts, string-validators.ts, parse-id.ts, parse-org-id.ts
│   ├── config/                #   cors-config.ts, numeric-config.ts, secret-keys.ts
│   └── lazy-module-loader.service.ts  # thin wrapper around Nest's LazyModuleLoader (stays at the root)
├── database/
│   ├── data-source.ts         # TypeORM DataSource config, read once from env vars (CLI + AppModule)
│   └── migrations/            # <timestamp>-<module>-<action>.ts
├── health/
│   ├── health.controller.ts   # GET /health.json (liveness) + GET /ready.json (readiness) — @Public()
│   └── health.service.ts      # readiness checks (database only)
├── auth/                      # first feature module — see docs/agents/modules/auth.md
│   ├── auth.module.ts
│   ├── auth.controller.ts
│   ├── auth.service.ts
│   ├── dto/
│   ├── entities/
│   └── events/
└── mail/                      # Mail module — always-on, general-purpose transactional email sender, no HTTP surface
    ├── mail.module.ts
    ├── mail.config.ts
    ├── mail.service.ts
    ├── mail.method.ts
    ├── mail.tokens.ts
    ├── render-template.ts
    ├── template-registry.ts
    └── templates/            # Filesystem email templates — subject.txt / body.txt / body.html per <name>/
```

Specs live in `backend/tests/<module>/`, mirroring the source tree, and test support lives in
`backend/tests/support/<module>/` — see
[Contributing](../contributing.md) for the placement rules. Jest only runs specs found under
`tests/` (`testMatch`), while its `roots` still include `src` so that the coverage report lists
source files no spec touches.

## Owned tables

Each module owns its tables under a distinct prefix (see [Modular Pattern](./modular-pattern.md)
for the rule) — Auth and Bank own tables today (Mail has no HTTP surface and no entities, see
`docs/agents/modules/mail.md`). Column-level detail lives in `docs/agents/modules/auth/entities.md`
(organizations in `docs/agents/modules/auth/organizations.md`) and, for
`bank`, in `docs/agents/modules/bank.md` and its `modules/bank/` pages, not repeated here.

| Table | Module | Notes |
|---|---|---|
| `auth_users` | Auth | Nullable `locale` `VARCHAR(16)`: the user's display locale (allowlist `USER_LOCALES`) |
| `auth_refresh_tokens` | Auth | |
| `auth_authorization_requests` | Auth | `user_id` is a logical FK (no physical FK, no cross-module JOIN) — `NULL` when the request's username didn't resolve to a real user |
| `auth_account_edit_lockouts` | Auth | `user_id` is a logical FK (no physical FK, no cross-module JOIN), unique — one row per user, upserted in place |
| `auth_organizations` | Auth | No owner column: ownership lives in the membership role |
| `auth_organization_memberships` | Auth | `organization_id` and `user_id` are **real** FKs (to `auth_organizations` and `auth_users`, same module) with `ON DELETE RESTRICT`; unique `(organization_id, user_id)` |
| `bank_accounts` | Bank | Owner columns `user_id` / `organization_id` are logical FKs to `auth` (no physical FK), both nullable; the `bank_accounts_exactly_one_owner` check requires exactly one of them. The generated `active_name_key` column (`IF(archived_at IS NULL, LOWER(name), NULL)`, collation `utf8mb4_0900_as_cs` so it is case- but not accent-insensitive) backs two unique indexes, `(user_id, active_name_key)` and `(organization_id, active_name_key)`, which are also the owner lookup indexes. The key and the check are added with raw SQL (TypeORM's MySQL driver supports neither), and the column is not mapped on the entity. Amounts are `BIGINT` minor units |
| `bank_transactions` | Bank | `account_id` is a **real** FK to `bank_accounts` (same module) with `ON DELETE RESTRICT`; index `(account_id, date, id)`. Nullable `sent_to_accountant_at` `DATETIME` (the accountant hand-off mark of provider-expense charges; no index). Nullable `reconciliation_id` FK to `bank_reconciliations` with `ON DELETE SET NULL` and an index (ticked / cleared rows). No owner columns: the owner is inherited through the account |
| `bank_debt_details` | Bank | 1:1 with `bank_accounts`: `account_id` is both the PK and a **real** FK to `bank_accounts.id` with `ON DELETE CASCADE` (the details row goes with the account). No owner columns: the owner is inherited through the account. `instalment_amount` is `BIGINT` minor units |
| `bank_investment_details` | Bank | 1:1 with `bank_accounts`: `account_id` is both the PK and a **real** FK to `bank_accounts.id` with `ON DELETE CASCADE` (the details row goes with the account). No owner columns: the owner is inherited through the account. `yield_rate` is `DECIMAL(7,4)`, `maturity_date` a `DATE`, `liquidity_days` an `INT` |
| `bank_credit_card_details` | Bank | Same 1:1 pattern as `bank_investment_details` (real FK `account_id`, `ON DELETE CASCADE`, no owner columns). `closing_day` / `due_day` are nullable `TINYINT`, `bills_from` a `DATE`; `paying_account_id` is a nullable real FK to `bank_accounts.id` with `ON DELETE SET NULL` |
| `bank_provider_expense_details` | Bank | 1:1 with `bank_accounts`: `account_id` is both the PK and a **real** FK to `bank_accounts.id` with `ON DELETE CASCADE` (the details row goes with the account). No owner columns: the owner is inherited through the account. `for_accountant` a boolean (default `true`), `provider_tax_id` a nullable `VARCHAR(32)`. The schedule lives on `bank_provider_bills` |
| `bank_provider_bills` | Bank | Recurring and one-off bills of a provider (renamed from `bank_bills`). `kind` (`recurring` / `one_off`, immutable); `description`; nullable `expected_amount` (`BIGINT` minor units), `notes`, the recurring group (`charge_frequency`, `due_day`, `due_month`, `bills_from`, `show_in_calendar`) and the one-off `due_date`. `provider_account_id` is a **real** FK to `bank_accounts` with `ON DELETE CASCADE`, `paying_account_id` one with `ON DELETE SET NULL`. The virtual generated column `recurring_description` (`IF(kind = 'recurring', description, NULL)`, unmapped) backs `UNIQUE (provider_account_id, recurring_description)`; indexes `(provider_account_id, kind, description)` and `(provider_account_id, due_date)`. No owner columns: the owner is inherited through the provider account |
| `bank_bill_payments` | Bank | One row per paid or skipped occurrence. Real FKs: `source_account_id`, `bill_id` (one-offs) and the indexed `provider_bill_id` (recurring provider bills) to `bank_provider_bills`, all `ON DELETE CASCADE`; `paying_account_id` and the three transaction ids with `ON DELETE SET NULL`. Unique `(source_account_id, derived_due_date)` (debts) and `(provider_bill_id, provider_bill_due_date)` over virtual, unmapped generated columns, and unique `bill_id`. No owner columns |
| `bank_reconciliations` | Bank | A statement checkpoint of an account. `account_id` is a **real** FK to `bank_accounts` with `ON DELETE CASCADE`; `statement_balance` is `BIGINT` minor units; `reconciled_at` is a nullable `DATETIME` (`NULL` = open). The virtual generated column `open_key` (`IF(reconciled_at IS NULL, account_id, NULL)`, unmapped) backs a unique index (one open statement per account); index `(account_id, statement_date)`. Created with raw SQL for the generated column. No owner columns |

## Build

`nest build` (via `nest-cli.json`) compiles against `tsconfig.build.json`, not `tsconfig.json`
directly — `tsconfig.build.json` extends the base config but pins `rootDir: ./src` and
`include: ["src/**/*.ts"]`,
so nothing under `backend/tests/` is compiled into `dist/`.
`tsconfig.json` intentionally does **not** set `incremental: true`: combined with `nest-cli.json`'s
`deleteOutDir: true`, an incremental build's `.tsbuildinfo` cache can believe stale output is
still current after `dist/` is wiped externally (e.g. a container restart) and skip re-emitting
entirely, breaking `nest start --watch`.

`nest-cli.json`'s `compilerOptions.assets` copies the non-TS files under `mail/templates/**`
into `dist/`, and the mail template registry resolves that directory via `import.meta.url` so it
works from `dist/mail/` as well as `src/mail/`.

## Routing convention

Every route the backend exposes must end in `.json` — Tent's `backend.php` rule
(`proxy/dev_configuration/rules/backend.php`) only forwards requests whose URI `ends_with`
`.json` to the backend; anything else falls through to the frontend/static catch-all. This
applies to **every** route, including ones that don't look like a resource fetch at a glance
(e.g. `POST /auth/login.json`, not `POST /auth/login`) — verify a new route end-to-end through a
live `ward_proxy` container, not just by hitting `ward_app` directly, before considering it
done.

## Data source

`src/database/data-source.ts` reads `WARD_MYSQL_*` env vars directly (`process.env`) — the
one deliberate exception to the DI-only rule below, since it's also consumed standalone by the
TypeORM CLI (`yarn migration:run`/`migration:revert`), outside Nest's DI container entirely.
`AppModule` builds its own, DI-friendly `TypeOrmModule.forRootAsync` options through
`ConfigService` instead of importing this file, so the two stay independently testable/usable.

## Origin Guard (CSRF)

`core/auth/origin.guard.ts` is the **first** global `APP_GUARD` in `AppModule`, registered ahead of
`JwtGuard`, so a forged cross-site request to an authenticated route gets `403` rather than
`401`. It checks only `POST`/`PUT`/`PATCH`/`DELETE`, deciding from the `Sec-Fetch-Site` and
`Origin` headers, and trusts exactly the origins resolved by `buildCorsOptions`
(`core/config/cors-config.ts`). Requests with neither header (non-browser clients, supertest e2e
specs) pass. See [`security.md`](./security.md#csrf) for the decision table and rationale.

## Health probes

`health/health.controller.ts` exposes two public, `never`-cached probes:

| Route | Purpose | Success | Failure |
|---|---|---|---|
| `GET /health.json` | liveness — the process is up; touches no dependency | `200 { "status": "ok" }` | — |
| `GET /ready.json` | readiness — dependencies are reachable | `200 { "status": "ok", "checks": { "database": "up" } }` | `503 { "status": "error", "checks": { "database": "down" } }` |

The readiness logic lives in `health/health.service.ts` (`HealthService#checkReadiness`), which
runs `SELECT 1` through the injected TypeORM `DataSource`. Only the database is checked — SMTP
is deliberately not. The body never carries error messages, hosts or stack
traces; a failed check is logged through `LoggerService` instead. The `503` is set on the
response (`@Res({ passthrough: true })`) rather than thrown, so `HttpExceptionFilter` does not
reshape it into the standard error body.

## JWT Guard

`core/auth/jwt.guard.ts` is registered as a global `APP_GUARD` in `AppModule`, so every route requires
a valid access token by default. Routes that must stay reachable without one (`/health.json`,
`/ready.json`, and the Auth module's own `login.json`/`register.json`/`refresh.json`/`logoff.json`) opt out with
`@Public()`. `JwtModule` itself is registered with `{ global: true }` in `AppModule` — without
that, only modules that import `JwtModule` directly (not just `AuthModule`) can inject
`JwtService`, which broke `AuthService`'s constructor resolution the first time this was wired up.

## Admin Guard

`core/auth/admin.guard.ts` is another global `APP_GUARD`, registered in `AppModule` right after
`JwtGuard` (`APP_GUARD`s run in registration order, and `AdminGuard` depends on `request.user`
already being populated by `JwtGuard`). It is a no-op unless the route (or controller) is
annotated `@AdminOnly()` (`core/auth/admin-only.decorator.ts`), in which case it requires
`request.user.isAdmin === true`, throwing `403 Forbidden` otherwise — it never re-verifies the
JWT itself. See `docs/agents/modules/auth/admin-and-events.md` ("Admin authorization") for the
`isAdmin` claim/provisioning details.

Organization roles are a separate mechanism: `OwnerContextGuard` reads the route's
`@MinOrgRole(role)` after resolving the owner context (404 first) and throws the uniform
`403 FORBIDDEN` when the member's role is too low. Ward's global `isAdmin` never bypasses it.
See [Organizations → Owner-context mechanism](../modules/auth/organizations/owner-context.md#owner-context-mechanism).

## Error responses

Every non-2xx JSON response has the same body, written by the global catch-all filter
`core/http/http-exception.filter.ts` (`HttpExceptionFilter`). It is registered in `AppModule` as an
`APP_FILTER` provider (not `app.useGlobalFilters` in `main.ts`) so it receives `LoggerService`
through DI and e2e test apps register it the same way (`build-auth-test-app.ts`). It covers
`ValidationPipe` failures, guard rejections, service exceptions and unexpected errors alike.

```json
{
  "error": {
    "code": "USERNAME_TAKEN",
    "message": "username is not available",
    "details": ["..."]
  },
  "statusCode": 409,
  "timestamp": "2026-09-28T12:00:00.000Z"
}
```

| Field | Notes |
|---|---|
| `error.code` | Always present. Category code by default; specific code when set at the throw site. |
| `error.message` | Always present, human-readable. For validation failures: the messages joined with `"; "`. |
| `error.details` | Only for `ValidationPipe` failures — the full list of validation messages. |
| `statusCode` | Same as the HTTP status. |
| `timestamp` | ISO-8601 (`new Date().toISOString()`). |

**Category codes** (`categoryCodeFor` in `core/http/error-codes.ts`), used when the throw site gives
no specific code:

| Status | Code |
|---|---|
| 400 (`ValidationPipe`, array `message`) | `VALIDATION_FAILED` |
| 400 (other) | `BAD_REQUEST` |
| 401 | `UNAUTHORIZED` |
| 403 | `FORBIDDEN` |
| 404 | `NOT_FOUND` |
| 409 | `CONFLICT` |
| 423 | `LOCKED` (`core/http/locked.exception.ts`'s `LockedException`) |
| 429 | `TOO_MANY_REQUESTS` |
| 500 / non-HTTP errors | `INTERNAL_ERROR` |
| any other status | `HTTP_<status>` |

**Specific codes** are attached at the throw site by passing an object response, with the
constant taken from `ErrorCodes` in `core/http/error-codes.ts` (never a repeated string literal):

```ts
throw new ConflictException({ code: ErrorCodes.USERNAME_TAKEN, message: 'username is not available' });
```

Current specific codes: `USERNAME_TAKEN` and `EMAIL_TAKEN` (`409`, from registration, account
edit and admin user edit). Pick the status by meaning — a uniqueness conflict is `409`, not `400`.

**Client errors from Express middleware.** Express body-parser failures other than malformed
JSON (which Nest itself turns into a `BadRequestException`) are http-errors-style plain errors
carrying a numeric `statusCode`/`status` — e.g. `413` for a body over the parser limit (100kb by
default), `415` for an unsupported charset/encoding, `400` for an aborted request. Any
non-`HttpException` error with a numeric 4xx `statusCode` (preferred) or `status` keeps that
status and its category code (`HTTP_413`, `HTTP_415`, `BAD_REQUEST`, ...), with the fixed
standard reason phrase from `node:http`'s `STATUS_CODES` as `error.message` (e.g.
`Payload Too Large`) — never the raw parser text. They are logged at `debug` only (`client
error`, status and error name, no stack) so anonymous clients cannot flood the error log.

**Unexpected errors.** Anything else that is not an `HttpException` answers `500` with
`{ code: 'INTERNAL_ERROR', message: 'Internal server error' }`; the real message and stack are
logged through `LoggerService#error('unhandled exception', ...)` and never sent to the client.

**Enumeration safety.** Errors that are deliberately uniform (e.g. `Invalid username or
password`, `Invalid or expired refresh token`, `Invalid or expired token`, the
authorization-request `Unable to authorize/deny this request` failures, and the `404` for an
unknown vs. wrong-token authorization request) must keep one status, one message and the
category code only. Never attach a specific code that would let a caller tell the underlying
cases apart.

## Dependency injection only

Classes never read env vars or import global state directly (`src/database/data-source.ts`
above is the sole, deliberate exception) — the DB connection, JWT secret, etc. are constructed
once (via `ConfigService`) and injected. See `docs/agents/contributing.md`'s DI rule.

## Testing

`yarn test` / `yarn coverage` (CI: `backend_tests`) stay database-free — those specs inject
mocked/fake TypeORM repositories rather than hitting MySQL. A separate integration suite runs
against a real MySQL:

- **Unit specs** (`*.spec.ts`): plain `jest.fn()`-based repository doubles, service instantiated
  directly (no `TestingModule` needed when there's no DI graph to exercise).
- **e2e specs** (`*.e2e-spec.ts`): a real `INestApplication` built via `Test.createTestingModule`,
  with each entity's repository token overridden
  (`.overrideProvider(getRepositoryToken(Entity)).useValue(fakeRepo)`) by a small in-memory fake
  (array-backed `findOne`/`findOneBy`/`find`/`count`/`create`/`save`/`update`, plus a
  `createQueryBuilder().update()` stub), driven end-to-end via `supertest`. The single shared
  fake lives in `tests/support/auth/in-memory-repo.ts` (`createInMemoryRepo`/`matchesCondition`,
  understanding the `isNull`/`moreThan`/`ilike` find operators and auto-filling `createdAt` on
  insert); the auth e2e specs get it wired up via `tests/support/auth/auth.controller.e2e.ts`'s
  `buildTestApp()`. This exercises real controller/service/DTO-validation/guard behavior without a
  real database.
- **`LazyModuleLoader`-dependent specs**: need a real Nest application context
  (`NestFactory.createApplicationContext`), not a bare `Test.createTestingModule` — the loader's
  internals (module scanning) aren't fully wired by the lightweight testing container.

- **Integration specs** (`*.integration-spec.ts`): run by `yarn test:integration` (its own
  `jest.integration.config.mjs`, `--runInBand`, no coverage) against the throwaway
  `ward_mysql_test` database (`mysql:9.3.0` on `tmpfs`; CI job
  `backend_integration`) — always via
  `docker-compose run --rm ward_tests yarn test:integration`, never on the host.
  The connection comes only from `WARD_TEST_MYSQL_*` (never the dev
  `WARD_MYSQL_*` vars; the harness refuses to run without
  `WARD_TEST_MYSQL_NAME`, since it drops every table). The shared harness lives in
  `tests/support/database/integration/`: `test-data-source.ts` (`createTestDataSource()` — retries for
  up to ~60 s while MySQL boots —, `resetDatabase()`, `runMigrationsUpTo()`) and
  `schema-inspection.ts` (`INFORMATION_SCHEMA` helpers). Build the service under test directly
  with the real `Repository`s from the test `DataSource`. Write one for migrations (seed rows in
  the pre-migration shape, then run the target), transactions/rollbacks, races and
  query-builder SQL; everything else stays a fake-backed unit/e2e spec. **Every new migration
  must be added to the harness's `MIGRATIONS` list** (TypeORM's `dist/**` globs don't resolve
  under `@swc/jest`) — `migrations-registry.integration-spec.ts` fails otherwise.
  A module's own integration specs go in `tests/<module>/<concern>/`, or in the source file's
  folder inside it (see [contributing](../contributing.md#backend-backend)), next to its other specs
  (for example `tests/bank/transfers/`), importing the harness across folders; only the schema
  and migration specs stay in `tests/database/integration/`.

`tests/database/` mirrors `src/database/`:

- **Root:** `mysql-ssl.spec.ts`, like its source `mysql-ssl.ts`.
- **`migrations/`:** the migration unit specs, named `<module>-<action>-migration.spec.ts`, which
  is the source name without its timestamp (for example `20261108120023-bank-create-bills.ts` is
  tested by `bank-create-bills-migration.spec.ts`). It is not split by module, because the source
  is not: the production glob `dist/database/migrations/[0-9]*.js` would skip sub-folders.
- **Support:** `tests/support/database/fake-query-runner.ts`, the `QueryRunner` double used by those specs.
- **`integration/`:** the MySQL-backed schema and migration specs. The shared harness they use
  lives in `tests/support/database/integration/` (see the "Integration specs" bullet above).
