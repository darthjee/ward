import type { INestApplication } from '@nestjs/common';
import { base, createAccount, send } from '../build-bank-test-app.js';

/**
 * @param {number | null} orgId - The organization, or `null` for Personal.
 * @param {string} [suffix] - What follows `transfer-schedules`, without `.json`.
 * @returns {string} The schedules path.
 */
export function schedulePath(orgId: number | null = null, suffix = ''): string {
  return `${base(orgId)}/transfer-schedules${suffix}.json`;
}

/**
 * Creates two accounts of one owner.
 * @param {INestApplication} app - The app.
 * @param {string} user - The acting user.
 * @param {number | null} [orgId] - The organization, or `null` for Personal.
 * @returns {Promise<{ source: number, destination: number }>} Their ids.
 */
export async function createPair(
  app: INestApplication,
  user: string,
  orgId: number | null = null,
): Promise<{ source: number; destination: number }> {
  const source = await createAccount(app, user, orgId, { name: `Source ${Math.random()}` });
  const destination = await createAccount(app, user, orgId, { name: `Destination ${Math.random()}` });

  return { source: source.id, destination: destination.id };
}

/**
 * @param {{ source: number, destination: number }} pair - The accounts.
 * @param {object} [fields] - Fields overriding the defaults.
 * @returns {object} A valid monthly create body.
 */
export function scheduleBody(pair: { source: number; destination: number }, fields: object = {}): Record<string, unknown> {
  return {
    source_account_id: pair.source,
    destination_account_id: pair.destination,
    amount: '150.00',
    frequency: 'monthly',
    due_day: 5,
    ...fields,
  };
}

/**
 * Creates a schedule through the API.
 * @param {INestApplication} app - The app.
 * @param {string} user - The acting user.
 * @param {number | null} orgId - The organization, or `null` for Personal.
 * @param {object} body - The create body.
 * @returns {Promise<Record<string, unknown> & { id: number }>} The created schedule.
 */
export async function createSchedule(
  app: INestApplication,
  user: string,
  orgId: number | null,
  body: object,
): Promise<Record<string, unknown> & { id: number }> {
  const response = await send(app, 'post', schedulePath(orgId), user, body).expect(201);

  return response.body.transfer_schedule;
}
