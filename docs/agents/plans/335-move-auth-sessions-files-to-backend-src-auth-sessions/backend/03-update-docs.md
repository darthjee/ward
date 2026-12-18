# Update the docs and close the Epic's docs
Fix the paths of the moved files, then document the final auth test layout.

In `docs/agents/modules/auth.md`, replace `## Testing` with `## Tests`, modelled on
`docs/agents/modules/bank.md#tests`. It should say:

- `backend/tests/auth/<concern>/` mirrors `backend/src/auth/<concern>/`, for `account`, `admin`,
  `device-authorization`, `organizations`, `password-recovery` and `sessions`.
- An e2e spec goes to the concern of the route it drives, even when its controller is the root
  `auth.controller.ts` (for example `sessions/auth.controller.refresh-logout.e2e-spec.ts`).
- Module-level and cross-concern specs, the shared `*.test-support.ts` fixtures and `support/` stay
  at the root.

Keep the descriptions of what the specs cover, with these corrections:

- `session.service.spec.ts` and `session-status.service.spec.ts` are now in `tests/auth/sessions/`.
- `tests/auth/auth.controller.e2e-spec.ts` no longer exists. Replace its entry with
  `auth.controller.login.e2e-spec.ts` (login flow) and `auth.controller.guard.e2e-spec.ts` (global
  `JwtGuard`) at the root, and `auth.controller.refresh-logout*.e2e-spec.ts` (rotation, replay and
  expiry rejection, logout) in `sessions/`.
- Check the "two throwaway controllers defined in the spec itself" claim against
  `auth.controller.guard.e2e-spec.ts` and its test-support file, and correct it if it is stale.
- Mention the two MySQL-backed integration specs, now in `sessions/`.
- `auth.service.recovery.spec.ts` and `auth.service.refresh-logout.spec.ts` are still at the root.

In `docs/agents/contributing.md`, the "Transitional state" bullet keeps one legacy layout: remove
the auth entry (#298) and reword for the single remaining `tests/database/` entry (#299). #299 was
open when this was planned; if it has been closed and its entry removed, drop the bullet instead.
In the next bullet, add an "Auth → Tests" link beside the Bank one.

## Files to Change
- `docs/agents/modules/auth.md` — `## Testing` becomes `## Tests`, as above
- `docs/agents/contributing.md` — transitional-state bullet, link to the auth tests section
- `docs/agents/backend/routes/auth.md` — `auth/session-status.service.ts` becomes `auth/sessions/session-status.service.ts`
- `docs/agents/backend/routes/admin.md` — `auth/token.service.ts` becomes `auth/sessions/token.service.ts`
- `docs/agents/modules/auth/jwt-refresh.md` — `auth/session.service.ts` becomes `auth/sessions/session.service.ts`
