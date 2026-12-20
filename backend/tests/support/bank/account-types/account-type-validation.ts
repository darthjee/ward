import type { AccountTypeSpec } from './account-type-spec.js';
import { type Body, uniqueName } from '../bank-e2e.js';
import { ALICE, base, send } from '../build-bank-test-app.js';

// Shared validation scenarios for the account-type specs (provider-expense, investment, debt): a
// table of nested bodies rejected on create and PATCH, and a table of nested bodies accepted on
// create. Both run inside `describe.each(CONTEXTS)`.

/**
 * Emits one test per case: the nested body is a 400 on create (no account row is written) and on
 * PATCH (the details row stays as created).
 * @param {AccountTypeSpec} spec - The spec helpers.
 * @param {number | null} orgId - The owner context.
 * @param {object} opts - The cases and the "details unchanged" assertion.
 * @param {Array<[string, Body]>} opts.cases - `[label, nested body]` pairs.
 * @param {(id: number) => void} opts.assertPristine - Asserts the details row of a freshly created account is untouched.
 * @returns {void}
 */
export function itRejectsNestedBodies<D extends { accountId: number }>(
  spec: AccountTypeSpec<D>,
  orgId: number | null,
  opts: { cases: Array<[string, Body]>; assertPristine: (id: number) => void },
): void {
  it.each(opts.cases)('rejects %s with a 400 on create and PATCH', async (_label, nested) => {
    const repos = spec.getRepos();
    const before = repos.accounts.rows.length;
    await send(spec.getApp(), 'post', `${base(orgId)}/accounts.json`, ALICE, {
      type: spec.type,
      name: uniqueName('Bad'),
      [spec.type]: nested,
    }).expect(400);
    expect(repos.accounts.rows.length).toBe(before);

    const created = await spec.create(orgId);
    await spec.patch(orgId, created.id, { [spec.type]: nested }).expect(400);
    opts.assertPristine(created.id);
  });
}

/**
 * Emits one test per case: the nested body is accepted on create and answered back.
 * @param {AccountTypeSpec} spec - The spec helpers.
 * @param {number | null} orgId - The owner context.
 * @param {object} opts - The cases.
 * @param {Array<[string, Body, Body]>} opts.cases - `[label, nested body, expected subset of the answered object]`.
 * @returns {void}
 */
export function itAcceptsNestedBodies<D extends { accountId: number }>(
  spec: AccountTypeSpec<D>,
  orgId: number | null,
  opts: { cases: Array<[string, Body, Body]> },
): void {
  it.each(opts.cases)('accepts %s', async (_label, nested, expected) => {
    const created = await spec.create(orgId, { [spec.type]: nested });

    expect(created[spec.type]).toMatchObject(expected);
  });
}
