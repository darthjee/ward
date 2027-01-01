# Post-handler invalidation

Add `InvalidatesPathsAfter(build)`, a new `CacheInvalidation` kind (`paths-after`) with the same
builder signature as `InvalidatesPaths`. The interceptor resolves it inside the `tap`, after the
handler succeeded: no early return before the handler, unsafe paths still dropped, no header for an
empty list or a thrown error. `owner`, `paths` and `none` keep their behaviour. The handler records
the written owners on the request (`request.invalidatedOwners?: OwnerScope[]`, a generic Core
augmentation).

The write-route coverage spec accepts the new kind, and its forbidden-path check (`/`, `/orgs`)
also evaluates it, with sample recorded owners on the sample request.

Relies on: [caching](../../../specs/recurring-transfers/security-operations.md#caching).

## Files to Change

- `backend/src/core/cache/cache-invalidation.decorator.ts`
- `backend/src/core/cache/cache-invalidation.interceptor.ts`
- `backend/tests/core/cache/cache-invalidation.decorator.spec.ts`
- `backend/tests/core/cache/cache-invalidation.interceptor.spec.ts`
- `backend/tests/core/cache/cache-policy.coverage.spec.ts`
