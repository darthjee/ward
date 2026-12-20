import { ConflictException } from '@nestjs/common';
import { buildReconciliationServices, type ReconciliationServices } from './build-reconciliation-services.js';
import { ReconciliationTicksDto } from '../../../../src/bank/reconciliations/dto/reconciliation.dto.js';
import { ReconciliationQuery } from '../in-memory/in-memory-reconciliation.query.js';

// Shared by the `ReconciliationService` unit specs (`reconciliation.service`,
// `reconciliation.service.tick`, `reconciliation.service.finish`).

/**
 * @param {number[]} tick - The transaction ids to tick.
 * @param {number[]} untick - The transaction ids to untick.
 * @returns {ReconciliationTicksDto} A ticks body.
 */
export const ticks = (tick: number[], untick: number[] = []): ReconciliationTicksDto =>
  Object.assign(new ReconciliationTicksDto(), { tick, untick });

/**
 * @param {Promise<unknown>} work - A call expected to reject.
 * @returns {Promise<unknown>} The rejection reason; throws when the call resolves.
 */
export async function failureOf(work: Promise<unknown>): Promise<unknown> {
  return work.then(() => { throw new Error('expected a rejection'); }, (error: unknown) => error);
}

/**
 * @param {Promise<unknown>} work - A call expected to reject with a 409.
 * @param {string} code - The expected error code.
 * @returns {Promise<void>} Resolves once the conflict has been asserted.
 */
export async function expectConflict(work: Promise<unknown>, code: string): Promise<void> {
  const error = await failureOf(work);

  expect(error).toBeInstanceOf(ConflictException);
  expect((error as ConflictException).getResponse()).toMatchObject({ code });
}

/**
 * Builds fresh services, resets the `ReconciliationQuery` counters and seeds one account opened
 * on 2026-01-01 with 1000.00; call it from each spec's `beforeEach`.
 *
 * @returns {Promise<{ s: ReconciliationServices; accountId: number }>} The services and the seeded account id.
 */
export async function setupReconciliationService(): Promise<{ s: ReconciliationServices; accountId: number }> {
  const s = buildReconciliationServices();
  ReconciliationQuery.lockCalls = [];
  ReconciliationQuery.countCalls = 0;
  const accountId = (await s.seedAccount({ openingDate: '2026-01-01', openingBalance: 100_000n })).id;

  return { s, accountId };
}
