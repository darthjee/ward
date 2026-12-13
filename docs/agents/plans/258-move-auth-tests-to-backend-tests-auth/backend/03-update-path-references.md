# Update path references in docs and comments

Update textual mentions of the old location so docs and agent instructions point at `backend/tests/auth/`. These are path-only edits.

- `backend/tests/auth/support/in-memory-repo.ts` (~line 177): comment mentions `src/auth/tests/integration/token-rotation.integration-spec.ts` → `tests/auth/integration/token-rotation.integration-spec.ts`. Comment only; no code change.
- `.claude/agents/backend.md` (~lines 146-148): the list of modules already moved to `backend/tests/` says "so far only `health`" → mention `health` and `auth`.
- `docs/agents/architecture/backend.md` (~lines 269, 271): `auth/tests/support/in-memory-repo.ts` and `auth/tests/auth.controller.e2e-test-support.ts` → `tests/auth/...` paths.
- `docs/agents/modules/auth.md` (~lines 35-61): ~15 mentions of `auth/tests/...` → `tests/auth/...`. If any of these now live in sub-docs (auth docs were split in #264 / #269), grep `docs/agents/` for `auth/tests` and update every hit.

Do not touch `docs/agents/issues/258-*.md` or the external URL in `support/in-memory-session-lookup.ts`.

## Files to Change
- `backend/tests/auth/support/in-memory-repo.ts` — comment path.
- `.claude/agents/backend.md` — moved-modules list.
- `docs/agents/architecture/backend.md` — helper paths.
- `docs/agents/modules/auth.md` (and any auth sub-docs under `docs/agents/` that mention `auth/tests`) — test paths.
