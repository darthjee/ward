import type { INestApplication } from '@nestjs/common';
import {
  ALICE,
  ALICE_ORG,
  base,
  BOB,
  BOB_ORG,
  buildBankTestApp,
  NOT_FOUND_BODY,
  send,
  withoutTimestamp,
} from './build-bank-test-app.js';
import type { InMemoryBankRepos } from './in-memory-bank-repos.js';
import { NOT_FOUND_CASES, type OwnerFixtures } from './owner-matrix.js';

// Shared e2e scenarios for the account-type specs (provider-expense, investment, debt): the
// uniform-404 matrix, the caching headers and the request / response logging guard are identical
// across types and only differ in the account type, the route table and a few type-specific
// assertions, which the specs pass in.

/** HTTP verbs used by the account-type route tables. */
export type Method = 'get' | 'post' | 'patch' | 'delete';

/** A JSON request body / extra account fields. */
export type Body = Record<string, unknown>;

/** One route of an account type's route table: `[title, method, path builder, body?]`. */
export type AccountRoute = [string, Method, (prefix: string, id: number | string) => string, object?];

/** Creates an account of the spec's type through the API. */
export type CreateAccount = (
  orgId: number | null,
  fields?: Body,
  user?: string,
) => Promise<Record<string, unknown> & { id: number }>;

/** Options of {@link describeUniform404}. */
export interface Uniform404Options {
  /** The account type, e.g. `provider_expense`, `investment` or `debt`. */
  type: string;
  /** The short type label used in the test title, e.g. `provider`, `investment` or `debt`. */
  label: string;
  /** The spec's route table. */
  routes: AccountRoute[];
  /** The spec's app (read lazily: it is assigned in the spec's `beforeAll`). */
  getApp: () => INestApplication;
  /** The spec's in-memory repositories (read lazily, like `getApp`). */
  getRepos: () => InMemoryBankRepos;
  /** Creates an account of the type. */
  create: CreateAccount;
  /** Asserts the type-specific part of the "nothing changed" check for one account. */
  assertUnchanged: (id: number) => void;
}

/** Options of {@link describeCaching}. */
export interface CachingOptions {
  /** The account type. */
  type: string;
  /** The spec's app (read lazily). */
  getApp: () => INestApplication;
  /** Creates an account of the type. */
  create: CreateAccount;
  /** A valid PATCH body for the type. */
  patchBody: Body;
}

/** Options of {@link describeRequestLogging}. */
export interface RequestLoggingOptions {
  /** The title of the emitted `describe`. */
  title: string;
  /** Runs the requests whose bodies must never be logged. */
  exercise: (app: INestApplication) => Promise<void>;
  /** Values that must not appear in anything logged while exercising. */
  secrets: string[];
}

const uniqueName = (label: string): string => `${label} ${Math.random().toString(36).slice(2)}`;

/**
 * Emits the `uniform 404` describe: every owner-context mismatch answers the same 404 on every
 * route, and none of them changes anything. Call it inside the spec's main `describe`.
 * @param {Uniform404Options} opts - The type, route table and type-specific hooks.
 * @returns {void}
 */
export function describeUniform404(opts: Uniform404Options): void {
  describe('uniform 404', () => {
    let fixtures: OwnerFixtures;
    let reference: object;

    beforeAll(async () => {
      fixtures = {
        alicePersonal: (await opts.create(null)).id,
        aliceOrg: (await opts.create(ALICE_ORG)).id,
        bobPersonal: (await opts.create(null, {}, BOB)).id,
        bobOrg: (await opts.create(BOB_ORG, {}, BOB)).id,
      } as OwnerFixtures;
      reference = withoutTimestamp(await send(opts.getApp(), 'get', '/bank/accounts/999999.json', ALICE).expect(404));
    });

    it('has the standard not-found body', () => {
      expect(reference).toEqual({ error: NOT_FOUND_BODY.error, statusCode: 404 });
    });

    describe.each(opts.routes)('%s', (_route, method, path, body) => {
      it.each(NOT_FOUND_CASES.map((matrixCase) => [matrixCase.label, matrixCase]))(
        'answers the identical 404 for %s',
        async (_label, { user, admin, orgId, accountId }) => {
          const response = await send(opts.getApp(), method, path(base(orgId), accountId(fixtures)), user, body, admin);

          expect(response.status).toBe(404);
          expect(withoutTimestamp(response)).toEqual(reference);
        },
      );
    });

    it(`answers the identical 404 on the ${opts.label} list and create for a non-member :orgId`, async () => {
      const list = await send(opts.getApp(), 'get', `/orgs/${BOB_ORG}/bank/accounts.json?type=${opts.type}`, ALICE).expect(404);
      const create = await send(opts.getApp(), 'post', `/orgs/${BOB_ORG}/bank/accounts.json`, ALICE, { type: opts.type, name: 'x' })
        .expect(404);

      [list, create].forEach((response) => expect(withoutTimestamp(response)).toEqual(reference));
    });

    it('changed nothing', () => {
      [fixtures.alicePersonal, fixtures.aliceOrg, fixtures.bobPersonal, fixtures.bobOrg].forEach((id) => {
        expect(opts.getRepos().accounts.rows.find((row) => row.id === id)?.archivedAt).toBeNull();
        opts.assertUnchanged(id);
      });
    });
  });
}

/**
 * Emits the `caching` describe: GETs are user-scoped cacheable, writes are `never`. Call it
 * inside the spec's main `describe`.
 * @param {CachingOptions} opts - The type, app getter, creator and PATCH body.
 * @returns {void}
 */
export function describeCaching(opts: CachingOptions): void {
  describe('caching', () => {
    it('sends X-Cache-Allow and the user-scoped Cache-Control on GETs', async () => {
      const created = await opts.create(null);

      for (const path of [`/bank/accounts.json?type=${opts.type}`, `/bank/accounts/${created.id}.json`]) {
        const response = await send(opts.getApp(), 'get', path, ALICE).expect(200);
        expect(response.headers['x-cache-allow']).toBe('true');
        expect(response.headers['x-skip-cache']).toBeUndefined();
        expect(response.headers['cache-control']).toBe('private, no-store');
      }
    });

    it('marks writes as never', async () => {
      const app = opts.getApp();
      const created = await send(app, 'post', '/bank/accounts.json', ALICE, { type: opts.type, name: uniqueName('Cache') })
        .expect(201);
      const patched = await send(app, 'patch', `/bank/accounts/${created.body.id}.json`, ALICE, opts.patchBody).expect(200);

      [created, patched].forEach((response) => {
        expect(response.headers['x-skip-cache']).toBe('true');
        expect(response.headers['cache-control']).toBe('no-store');
      });
    });
  });
}

/**
 * Emits a top-level `describe` that boots its own app at debug log level and asserts that
 * nothing in `secrets` is ever logged while `exercise` runs.
 * @param {RequestLoggingOptions} opts - The title, the requests to run and the secrets to look for.
 * @returns {void}
 */
export function describeRequestLogging(opts: RequestLoggingOptions): void {
  describe(opts.title, () => {
    let app: INestApplication;

    beforeAll(async () => {
      ({ app } = await buildBankTestApp({ WARD_LOG_LEVEL: 'debug' }));
    }, 30_000);

    afterAll(async () => {
      await app.close();
    });

    it('never logs request or response bodies', async () => {
      const methods = ['debug', 'info', 'log', 'warn', 'error'] as const;
      const spies = methods.map((method) => jest.spyOn(console, method).mockImplementation(() => undefined));

      try {
        await opts.exercise(app);

        const logged = JSON.stringify(spies.flatMap((spy) => spy.mock.calls));
        opts.secrets.forEach((marker) => {
          expect(logged).not.toContain(marker);
        });
      } finally {
        spies.forEach((spy) => spy.mockRestore());
      }
    });
  });
}
