import type { INestApplication } from '@nestjs/common';
import { uniqueName } from '../bank-e2e.js';
import { base, send } from '../build-bank-test-app.js';

/**
 * Creates a category through the API.
 * @param {INestApplication} app - The app.
 * @param {string} user - The acting user.
 * @param {number | null} orgId - The organization, or `null` for Personal.
 * @param {object} fields - Body fields overriding the defaults.
 * @returns {Promise<Record<string, unknown>>} The created category.
 */
export async function createCategory(
  app: INestApplication,
  user: string,
  orgId: number | null,
  fields: object = {},
): Promise<Record<string, unknown> & { id: number }> {
  const response = await send(app, 'post', `${base(orgId)}/categories.json`, user, {
    name: uniqueName('Category'),
    kind: 'expense',
    ...fields,
  }).expect(201);

  return response.body;
}
