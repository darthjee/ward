import 'express';
import type { AccessTokenPayload } from '../core/auth/access-token-payload.js';
import type { OwnerContext } from '../core/owner/owner-context.js';

declare module 'express' {
  interface Request {
    user?: AccessTokenPayload;
    ownerContext?: OwnerContext;
  }
}
