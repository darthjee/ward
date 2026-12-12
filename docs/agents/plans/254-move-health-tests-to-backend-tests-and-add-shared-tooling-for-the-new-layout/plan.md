# Plan: Move health tests to backend/tests and add shared tooling for the new layout

Issue: [254-move-health-tests-to-backend-tests-and-add-shared-tooling-for-the-new-layout.md](../../issues/254-move-health-tests-to-backend-tests-and-add-shared-tooling-for-the-new-layout.md)

## Overview
First sub-issue of Epic #253. It widens Jest, TypeScript and ESLint so specs under both `backend/src/**/tests/` and the new `backend/tests/**` run, type-check and lint. Coverage stays limited to `src/`, and `nest build` keeps emitting `dist/main.js`. It then moves the two `health` specs to `backend/tests/health/` and adds a transitional spec-location rule to the backend agent instructions. All work is in the backend agent's scope. No infra, CI, proxy or cache change is needed.

See [backend.md](backend.md) for the full plan.
