import type { Request } from 'express';

/**
 * The cached paths the reminder sweep changed: `/bank` when it created at least one in-app item.
 * @param {Request} request - The handled sweep request.
 * @returns {string[]} `['/bank']`, or empty when nothing was created.
 */
export function reminderSweepInvalidation(request: Request): string[] {
  return (request.inAppRemindersCreated ?? 0) > 0 ? ['/bank'] : [];
}
