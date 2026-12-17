# Update docs paths and verify
Update the doc that names a moved file, re-check docs, then run the full verification and record
the after-counts for the PR.

- `docs/agents/environment-variables.md`: the `WARD_ACCOUNT_EDIT_MAX_ATTEMPTS` and
  `WARD_ACCOUNT_EDIT_LOCK_MS` rows point at `backend/src/auth/account-edit-abuse-guard.service.ts`;
  change to `backend/src/auth/account/account-edit-abuse-guard.service.ts`.
- Re-grep `docs/agents/` and `AGENTS.md` for `account.service`, `account-edit-abuse-guard`,
  `update-account.dto`, `auth.controller.account` (ignore the issue/plan files and bank paths).
  `docs/agents/backend/routes/auth.md` and `docs/agents/backend/routes/auth/account.md` name no
  file paths today, so they should need no change.
- Run via docker-compose: `yarn typecheck`, `yarn lint`, `yarn build`, `yarn coverage`,
  `yarn test:integration`. Suite/test counts must match the baseline from step 01 and coverage
  must not drop. Record before/after counts and coverage in the commit/PR description.

## Files to Change
- `docs/agents/environment-variables.md` — update the two `WARD_ACCOUNT_EDIT_*` file paths
