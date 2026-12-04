# Verify equivalence
Capture the baseline before deleting the old file: run
`docker-compose run --rm ward_tests yarn test src/bank/tests/bills` on the parent commit and
record the passing count, which should be 119. After the split, run the same command again.
The total across the three new files must again be 119 (crud 66, not-found 47, races 6).

Also check:
- Declared blocks: `grep -cE "^\s*it(\.each)?\("` per file. The sum must be 31.
- Titles: inside the `ward_tests` container, sort the old and new titles with
  `grep -oP "(?<=it\(')[^']+" … | sort | uniq -c`. The two lists must match entry for entry.
- `grep -rn "const CONTEXTS\|const uniqueName\|const ACCOUNT_NOT_FOUND" backend/src/bank/tests/bills* backend/src/bank/tests/support/bills*`
  must return nothing.
- `git status` must show only the six expected file changes.
- `yarn coverage`, `yarn test:integration`, `yarn lint` and `yarn typecheck` (all through
  `docker-compose run --rm ward_tests`) must be green.

Report the declared count (31) and the executed count (119) in the PR.

## Files to Change
- none (verification only)
