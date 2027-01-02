import 'express';
import type { AccessTokenPayload } from '../core/auth/access-token-payload.js';
import type { OwnerContext, OwnerScope } from '../core/owner/owner-context.js';

declare module 'express' {
  interface Request {
    user?: AccessTokenPayload;
    ownerContext?: OwnerContext;
    /** Owners whose data the handler wrote, read by `InvalidatesPathsAfter()` builders. */
    invalidatedOwners?: OwnerScope[];
    /** In-app items the reminder sweep created, read by its invalidation builder. */
    inAppRemindersCreated?: number;
  }
}
