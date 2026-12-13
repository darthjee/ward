# Record baseline and move the files

Before moving anything, record the baseline so parity can be proven later. Run these through `docker-compose run` against the backend service:
- `yarn test`: note the suite and test totals.
- `yarn test:integration`: note the suite and test totals.
- `yarn coverage`: keep the summary and per-file table, or `coverage/coverage-summary.json` / `lcov.info`, for `src/bank/**`.

Then move the whole tree with history:

```bash
mkdir -p backend/tests
git mv backend/src/bank/tests backend/tests/bank
```

After the move, `backend/tests/bank/` keeps the same subtree (flat specs plus `support/`), and `backend/src/bank/tests/` no longer exists. Commit the pure rename on its own, before any content edits. This helps git detect renames in review.

## Files to Change
- `backend/src/bank/tests/**` → `backend/tests/bank/**` — pure `git mv` of all 191 files (144 top-level, 47 in `support/`).
