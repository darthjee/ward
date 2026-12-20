import type { AccountTypeSpec } from './account-type-spec.js';
import { type Body, uniqueName } from '../bank-e2e.js';
import { ALICE, base, createAccount, send } from '../build-bank-test-app.js';

// Shared e2e scenarios for the account-type specs (provider-expense, investment, debt), on top of
// `account-type-e2e.ts`: the describe / it blocks whose shape is identical across types (type
// change, currency lock, archived account, delete, name uniqueness, list). All of them take the
// spec's `accountTypeSpec` helpers and run inside `describe.each(CONTEXTS)`.

/** Options of {@link describeArchivedAccount}. */
export interface ArchivedAccountOptions {
  title: string;
  itTitle: string;
  /** Extra fields of the archived account. */
  fullFields: Body;
  /** The nested object the rename answers. */
  expected: object;
  /** Bodies answering 409 ACCOUNT_ARCHIVED. */
  lockedBodies: Body[];
  /** Bodies the validation pipe rejects with 400 before the service. */
  malformedBodies: Body[];
  /** Asserts the details row kept its values. */
  assertKept: (id: number) => void;
}

/** Options of {@link describeList}. */
export interface ListOptions {
  /** The plural used in the default list title, e.g. `debts`. */
  plural: string;
  /** The other types listed (`regular` reuses the regular account every list creates). */
  queryTypes: string[];
  /** Reads `AccountBalancesQuery.groupedCalls` (the spec's mocked module). */
  balanceCalls: () => number;
  /** A repository the list must never read, e.g. the bills. */
  untouched?: { what: string; calls: () => number };
  /** Overrides the "lists only ..." title. */
  listTitle?: string;
}

/**
 * Emits the "rejects a type change" test: PATCHing `type`, even to the same type, is a 400.
 * @param {AccountTypeSpec} spec - The spec helpers.
 * @param {number | null} orgId - The owner context.
 * @returns {void}
 */
export function itRejectsATypeChange<D extends { accountId: number }>(spec: AccountTypeSpec<D>, orgId: number | null): void {
  it('rejects a type change', async () => {
    const created = await spec.create(orgId);

    await spec.patch(orgId, created.id, { type: 'regular' }).expect(400);
    await spec.patch(orgId, created.id, { type: spec.type }).expect(400);
  });
}

/**
 * Emits the "locks the currency" test: once the account has a transaction, a currency change is a 409.
 * @param {AccountTypeSpec} spec - The spec helpers.
 * @param {number | null} orgId - The owner context.
 * @param {object} opts - The noun used in the title and the account's extra fields.
 * @param {string} opts.noun - E.g. `the debt`.
 * @param {Body} opts.fields - Extra fields of the account (at least an `opening_date`).
 * @returns {void}
 */
export function itLocksTheCurrencyAfterTransactions<D extends { accountId: number }>(
  spec: AccountTypeSpec<D>,
  orgId: number | null,
  opts: { noun: string; fields: Body },
): void {
  it(`locks the currency once ${opts.noun} has transactions`, async () => {
    const created = await spec.create(orgId, opts.fields);
    await spec.addTransaction(orgId, created.id).expect(201);

    const locked = await spec.patch(orgId, created.id, { currency: 'JPY' }).expect(409);
    expect(locked.body.error.code).toBe('CURRENCY_LOCKED');
  });
}

/**
 * Emits the archived-account describe: only a rename is accepted, any nested field is a 409
 * (malformed bodies stay 400) and writing a transaction is a 409.
 * @param {AccountTypeSpec} spec - The spec helpers.
 * @param {number | null} orgId - The owner context.
 * @param {ArchivedAccountOptions} opts - The titles, account fields, bodies and final assertion.
 * @returns {void}
 */
export function describeArchivedAccount<D extends { accountId: number }>(
  spec: AccountTypeSpec<D>,
  orgId: number | null,
  opts: ArchivedAccountOptions,
): void {
  describe(opts.title, () => {
    it(opts.itTitle, async () => {
      const created = await spec.create(orgId, { opening_date: '2026-01-01', ...opts.fullFields });
      await spec.archive(orgId, created.id).expect(200);

      const renamed = await spec.patch(orgId, created.id, { name: uniqueName('Old') }).expect(200);
      expect(renamed.body[spec.type]).toEqual(opts.expected);

      for (const body of opts.lockedBodies) {
        const response = await spec.patch(orgId, created.id, body).expect(409);
        expect(response.body.error.code).toBe('ACCOUNT_ARCHIVED');
      }

      for (const body of opts.malformedBodies) {
        await spec.patch(orgId, created.id, body).expect(400);
      }

      const write = await spec.addTransaction(orgId, created.id).expect(409);
      expect(write.body.error.code).toBe('ACCOUNT_ARCHIVED');
      opts.assertKept(created.id);
    });
  });
}

/**
 * Emits the `delete` describe: an account without transactions is deleted with its details row,
 * one with transactions answers 409 and keeps them.
 * @param {AccountTypeSpec} spec - The spec helpers.
 * @param {number | null} orgId - The owner context.
 * @param {object} opts - The noun used in the titles and the account's extra fields.
 * @param {string} opts.noun - E.g. `a debt`.
 * @param {Body} opts.fullFields - Extra fields of the account deleted without transactions.
 * @returns {void}
 */
export function describeDelete<D extends { accountId: number }>(
  spec: AccountTypeSpec<D>,
  orgId: number | null,
  opts: { noun: string; fullFields: Body },
): void {
  describe('delete', () => {
    it(`deletes ${opts.noun} without transactions together with its details row`, async () => {
      const created = await spec.create(orgId, opts.fullFields);

      await send(spec.getApp(), 'delete', spec.accountPath(orgId, created.id), ALICE).expect(204);

      expect(spec.detailsOf(created.id)).toBeUndefined();
      await send(spec.getApp(), 'get', spec.accountPath(orgId, created.id), ALICE).expect(404);
    });

    it(`answers 409 for ${opts.noun} with transactions and keeps its details`, async () => {
      const created = await spec.create(orgId, { opening_date: '2026-01-01' });
      await spec.addTransaction(orgId, created.id).expect(201);

      const response = await send(spec.getApp(), 'delete', spec.accountPath(orgId, created.id), ALICE).expect(409);

      expect(response.body.error.code).toBe('ACCOUNT_HAS_TRANSACTIONS');
      expect(spec.detailsOf(created.id)).toBeDefined();
    });
  });
}

/**
 * Emits the `name uniqueness across types` describe: an active account of another type with the
 * same name (case-insensitive) clashes on create, rename and, optionally, unarchive.
 * @param {AccountTypeSpec} spec - The spec helpers.
 * @param {number | null} orgId - The owner context.
 * @param {object} opts - The name seed, the other types and whether to check unarchive.
 * @param {string} opts.seed - The label of the clashing name.
 * @param {Array<[string, Body]>} opts.others - `[type label, extra fields]` of the clashing accounts.
 * @param {boolean} opts.unarchive - Whether to also check the unarchive clash.
 * @returns {void}
 */
export function describeNameUniquenessAcrossTypes<D extends { accountId: number }>(
  spec: AccountTypeSpec<D>,
  orgId: number | null,
  opts: { seed: string; others: Array<[string, Body]>; unarchive: boolean },
): void {
  const title = `clashes with an active %s account (case-insensitive) on create, rename${opts.unarchive ? ' and unarchive' : ''}`;

  describe('name uniqueness across types', () => {
    it.each(opts.others)(title, async (_type, other) => {
      const app = spec.getApp();
      const name = uniqueName(opts.seed);
      await createAccount(app, ALICE, orgId, { name, ...other });

      const create = await send(app, 'post', `${base(orgId)}/accounts.json`, ALICE, { type: spec.type, name: name.toUpperCase() });
      expect(create.status).toBe(409);
      expect(create.body.error.code).toBe('ACCOUNT_NAME_TAKEN');

      const account = await spec.create(orgId);
      const rename = await spec.patch(orgId, account.id, { name: name.toLowerCase() }).expect(409);
      expect(rename.body.error.code).toBe('ACCOUNT_NAME_TAKEN');

      if (opts.unarchive) {
        const archivedName = uniqueName('Itaú');
        const archived = await spec.create(orgId, { name: archivedName });
        await spec.archive(orgId, archived.id).expect(200);
        await createAccount(app, ALICE, orgId, { name: archivedName.toUpperCase(), ...other });
        const unarchive = await send(app, 'post', `${base(orgId)}/accounts/${archived.id}/unarchive.json`, ALICE).expect(409);
        expect(unarchive.body.error.code).toBe('ACCOUNT_NAME_TAKEN');
      }
    });
  });
}

/**
 * Emits the `list` describe: `?type=` lists only the type, sorted by name, archived ones only
 * when asked, and the list loads balances and details with one batch each (no N+1).
 * @param {AccountTypeSpec} spec - The spec helpers.
 * @param {number | null} orgId - The owner context.
 * @param {ListOptions} opts - The plural, the other types and the call counters.
 * @returns {void}
 */
export function describeList<D extends { accountId: number }>(spec: AccountTypeSpec<D>, orgId: number | null, opts: ListOptions): void {
  const prefix = base(orgId);

  describe('list', () => {
    it(opts.listTitle ?? `lists only ${opts.plural}, sorted by name, hiding archived ones unless asked`, async () => {
      const app = spec.getApp();
      const tag = uniqueName('List');
      const zed = await spec.create(orgId, { name: `${tag} zed` });
      const alpha = await spec.create(orgId, { name: `${tag} Alpha` });
      const archived = await spec.create(orgId, { name: `${tag} middle` });
      const others: Record<string, number> = { regular: (await createAccount(app, ALICE, orgId, { name: `${tag} regular` })).id };
      for (const type of opts.queryTypes.filter((other) => other !== 'regular')) {
        others[type] = (await createAccount(app, ALICE, orgId, { type, name: `${tag} ${type}` })).id;
      }
      await spec.archive(orgId, archived.id).expect(200);

      const ids = async (query: string): Promise<number[]> => {
        const response = await send(app, 'get', `${prefix}/accounts.json${query}`, ALICE).expect(200);
        return response.body.filter((row: { name: string }) => row.name.startsWith(tag)).map((row: { id: number }) => row.id);
      };

      expect(await ids(`?type=${spec.type}`)).toEqual([alpha.id, zed.id]);
      expect(await ids(`?type=${spec.type}&archived=true`)).toEqual([alpha.id, archived.id, zed.id]);
      expect(await ids('')).toEqual([others.regular]);
      for (const type of opts.queryTypes) {
        expect(await ids(`?type=${type}`)).toEqual([others[type]]);
      }
    });

    const never = opts.untouched ? `, and never reads ${opts.untouched.what} for the details` : '';
    it(`loads balances and details with one batch each (no N+1)${never}`, async () => {
      await spec.create(orgId);
      await spec.create(orgId);
      const balancesBefore = opts.balanceCalls();
      const detailsBefore = spec.detailsTable().findCalls;
      const untouchedBefore = opts.untouched?.calls();

      const response = await send(spec.getApp(), 'get', `${prefix}/accounts.json?type=${spec.type}&archived=true`, ALICE).expect(200);

      expect(response.body.length).toBeGreaterThan(2);
      expect(opts.balanceCalls() - balancesBefore).toBe(1);
      expect(spec.detailsTable().findCalls - detailsBefore).toBe(1);
      expect(opts.untouched?.calls()).toBe(untouchedBefore);
    });
  });
}
