# Move the sessions services
`git mv` the three services into `backend/src/auth/sessions/`, then rewrite the relative imports.
Keep the `.js` extension on every specifier.

Inside the moved files:

- `./entities/…` becomes `../entities/…`
- `../core/auth/…` becomes `../../core/auth/…`
- `./token.service.js` in `session-status.service.ts` stays as is: both files move together.

In the importers:

- root files: `./<name>.service.js` becomes `./sessions/<name>.service.js`
- files in concern folders: `../token.service.js` becomes `../sessions/token.service.js`

Leave the `github.com/darthjee/kerghan` URL in `session.service.ts` unchanged: it points at another
repository.

## Files to Change
- `backend/src/auth/token.service.ts` → `backend/src/auth/sessions/token.service.ts` — move, fix imports
- `backend/src/auth/session.service.ts` → `backend/src/auth/sessions/session.service.ts` — move, fix imports
- `backend/src/auth/session-status.service.ts` → `backend/src/auth/sessions/session-status.service.ts` — move, fix imports
- `backend/src/auth/auth.module.ts` — imports of the three services
- `backend/src/auth/auth.controller.ts` — import of `SessionStatusService`
- `backend/src/auth/auth.service.ts` — import of `TokenService` and `AuthResult`
- `backend/src/auth/auth-response.ts` — type import of `AuthResult`
- `backend/src/auth/admin/admin.service.ts` — import of `TokenService`
- `backend/src/auth/device-authorization/authorization-request.service.ts` — import of `TokenService`
- `backend/src/auth/device-authorization/authorization-request-result.ts` — type import of `AuthResult`
- `backend/src/core/auth/jwt.guard.ts` — comment: `auth/token.service.ts` becomes `auth/sessions/token.service.ts`
- `backend/src/core/auth/access-token-payload.ts` — comment: `backend/src/auth/token.service.ts` becomes `backend/src/auth/sessions/token.service.ts`
