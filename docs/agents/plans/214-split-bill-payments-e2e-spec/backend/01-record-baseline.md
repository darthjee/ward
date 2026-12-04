# Record baseline test list

Capture the full list of tests from the current spec before changing anything. It is the reference for the parity check in step 05.

1. Run `docker-compose run --rm ward_tests yarn jest src/bank/tests/bill-payments --json --outputFile=/tmp/before.json`. Write the output file inside the container's mounted workspace, or copy it out, so it is still there in step 05.
2. Extract each test's `fullName`, strip the leading `bill payments (e2e) ` prefix, sort the list, and record the total count. The count goes in the PR description.

`owner contexts` is nested under the same top-level describe as `describe.each`, so a single prefix strip normalises every test.

## Files to Change

- None. This step only produces a scratch artefact, outside the repo or git-ignored.
