# Verify the move

1. Confirm `frontend/assets/js/client/` and `frontend/specs/assets/js/client/` contain only the
   `api/`, `auth/`, `bank/`, `events/` folders (no file at the root).
2. Search for old paths and fix any hit: `client/ApiClient`, `client/ApiError`,
   `client/isSessionExpired`, `client/pickDefined` (without `api/`), `'./auth/`, `'./events/`
   inside `client/api/`, and `module:client/ApiClient` in `frontend/`.
3. Run, through docker only:
   - `docker-compose run --rm ward_fe yarn coverage` (or `yarn test`) — spec count must equal
     the baseline from step 01, and coverage must not drop.
   - `docker-compose run --rm ward_fe yarn lint`
   - `docker-compose run --rm ward_fe yarn build`
4. Check `git status`/`git diff -M --stat` shows the 10 moves as renames and only import/JSDoc
   line changes elsewhere.

## Files to Change
- None (verification only); fix any leftover hit in the file where it is found.
