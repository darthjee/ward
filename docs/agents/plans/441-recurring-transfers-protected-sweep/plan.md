# Plan: Recurring transfers: protected sweep

Issue: [441-recurring-transfers-protected-sweep.md](../../issues/441-recurring-transfers-protected-sweep.md)

## Overview
Add the protected sweep that turns due transfer-schedule occurrences into linked transfer pairs, reusing the manual transfer writer, with retries and post-handler cache invalidation.

Spec: [recurring transfers](docs/agents/specs/recurring-transfers/specs.md)
Spec revision: `sha256:5a6b3109e00046f197825b36f85dbd4cdfe55acf8ad537bccce240b46d5ee319`
The spec wins on technical detail; the issue on scope.

See [backend.md](backend.md) for the full plan.

Architect follow-ups: record the post-handler `InvalidatesPaths` form in `docs/agents/architecture/caching.md` and add an empty `WARD_TRANSFER_SWEEP_SECRET` to `.env.dev.sample`.
