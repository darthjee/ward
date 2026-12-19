# Verify the move

1. Run every command in [CI Checks](../backend.md#ci-checks). If `import/order` fails after the path changes, reorder the imports (`yarn lint_fix`) and confirm nothing else was modified.
2. Compare the `yarn coverage` and `yarn test:integration` suite and test totals with the baseline from step 01. They must be identical.
3. Stage the changes and check `git diff --cached -M --stat`: 75 spec renames plus one helper rename. Read the content hunks: only paths, import order and comments may differ.
4. Search `backend/` and `docs/agents/` (excluding `issues/` and `plans/`) for the old paths of the moved files. None may remain.
5. Confirm that the specs the issue lists as staying did not move, and that no new folder holds a single spec.

## Files to Change
- None; only fixes for problems found here.
