import { createHash, timingSafeEqual } from 'node:crypto';
import type { ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import { ownerNotFound } from '../core/validation/parse-id.js';

/** The request header carrying a sweep's shared secret. */
export const SWEEP_SECRET_HEADER = 'x-ward-sweep-secret';

// Digests have a fixed length, so the comparison leaks nothing about the secret's.
const digest = (value: string): Buffer => createHash('sha256').update(value).digest();

/**
 * Compares the request's sweep secret header with the expected secret, in constant time.
 * @param {ExecutionContext} context - The current request's execution context.
 * @param {string | null} secret - The expected secret, or `null` when the sweep is off.
 * @returns {boolean} `true` for the right secret.
 * @throws {NotFoundException} The uniform 404 for a missing or wrong header, or an unset secret.
 */
export function checkSweepSecret(context: ExecutionContext, secret: string | null): boolean {
  const sent = context.switchToHttp().getRequest<Request>().headers[SWEEP_SECRET_HEADER];

  if (secret === null || typeof sent !== 'string' || !timingSafeEqual(digest(sent), digest(secret))) {
    throw ownerNotFound();
  }

  return true;
}
