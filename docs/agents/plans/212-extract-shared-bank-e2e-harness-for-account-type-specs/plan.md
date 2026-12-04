# Plan: Extract shared bank e2e harness for account-type specs

Issue: [212-extract-shared-bank-e2e-harness-for-account-type-specs.md](../../issues/212-extract-shared-bank-e2e-harness-for-account-type-specs.md)

## Overview
Pure test refactor inside `backend/src/bank/tests/`: add a shared harness
`support/account-type-e2e.ts` exporting `describeUniform404`, `describeCaching` and
`describeRequestLogging`, then migrate the `debt`, `investment` and `provider-expense`
account e2e specs to it while keeping every `describe`/`it` title and assertion unchanged.

See [backend.md](backend.md) for the full plan.
