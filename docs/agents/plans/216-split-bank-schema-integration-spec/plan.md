# Plan: Split bank-schema integration spec

Issue: [216-split-bank-schema-integration-spec.md](../../issues/216-split-bank-schema-integration-spec.md)

## Overview
Split `backend/src/database/tests/integration/bank-schema.integration-spec.ts` (1015 lines, 69 tests) into three `bank-schema.<axis>.integration-spec.ts` files (tables, provider-bills, schedule-fields) along the existing `describe` boundaries. Move the helpers used by two or more files into a new `integration/support/bank-seed.ts`, and move `indexColumns` into `schema-inspection.ts`. This touches only test code inside `backend/`.

See [backend.md](backend.md) for the full plan.
