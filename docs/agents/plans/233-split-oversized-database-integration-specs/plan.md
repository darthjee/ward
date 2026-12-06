# Plan: Split oversized database integration specs

Issue: [233-split-oversized-database-integration-specs.md](../../issues/233-split-oversized-database-integration-specs.md)

## Overview

Split the three oversized MySQL integration specs in `backend/src/database/tests/integration/`
(`bank-schema.tables` 653 lines, `reconciliation` 407, `bill-payments` 369) into topic-focused
`.integration-spec.ts` files of at most 300 lines each, extracting a shared migrated-data-source
lifecycle helper and seed/setup helpers into `support/`. No test is added, removed or renamed;
no production code changes. All work is in `backend/`.

See [backend.md](backend.md) for the full plan.
