import type { Request } from 'express';

/**
 * The cached paths the scheduled-transfer sweep changed, from the owners its handler recorded:
 * `/bank` when any personal owner was written and `/orgs/<id>/bank` per organization written.
 * @param {Request} request - The handled sweep request.
 * @returns {string[]} The distinct paths; empty when nothing was written.
 */
export function transferSweepInvalidation(request: Request): string[] {
  const paths = (request.invalidatedOwners ?? [])
    .map((owner) => owner.kind === 'user' ? '/bank' : `/orgs/${owner.organizationId}/bank`);

  return [...new Set(paths)];
}
