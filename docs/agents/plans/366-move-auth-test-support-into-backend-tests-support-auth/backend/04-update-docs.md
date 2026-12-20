# Update the Auth and backend docs

Update only the documentation that points at the moved files or states the old layout:

- `docs/agents/modules/auth.md`: the "Root" and "`support/`" rules (around lines 47 to 49), which
  say the shared `*.test-support.ts` fixtures stay at `backend/tests/auth/`, and every old path in
  the file (for example lines 57, 65, 72, 82 to 87).
- `docs/agents/architecture/backend.md`: the e2e specs section (around lines 267 to 275), which
  names `tests/auth/support/in-memory-repo.ts` and `tests/auth/auth.controller.e2e-test-support.ts`
  (`buildTestApp()`).
- `docs/agents/contributing.md` (lines 137 to 139): remove Auth from the sentence "Database, Auth
  and Bank are still being moved (Epic #363)". This is outside the issue's listed documentation;
  keep it in the same commit, and flag it in the report.

Final search after the docs are updated: no old path may remain in `backend/`, `docs/agents/`
(excluding `issues/` and `plans/`), `.claude/agents/` or `.github/agents/` for what this issue
moves. Look for `tests/auth/support`, `test-support` and `auth/support`.

## Files to Change
- `docs/agents/modules/auth.md` — rules and paths for `tests/auth/` and `tests/support/auth/`
- `docs/agents/architecture/backend.md` — e2e specs section paths
- `docs/agents/contributing.md` — the Epic #363 status sentence for Auth only
