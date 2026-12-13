# Plan: Move core tests to backend/tests/core

Issue: [255-move-core-tests-to-backend-tests-core.md](../../issues/255-move-core-tests-to-backend-tests-core.md)

## Overview
Part of Epic #253. Move the 36 files under `backend/src/core/tests/` to `backend/tests/core/` with `git mv`, rewrite their imports into `src/` as plain relative `.js` imports, fix the `SRC_ROOT` computation in `support/route-discovery.ts`, and update the docs that point at the old path. The shared Jest, tsconfig and ESLint support for `tests/` already landed with #254, so no config changes are needed.

See [backend.md](backend.md) for the full plan.
