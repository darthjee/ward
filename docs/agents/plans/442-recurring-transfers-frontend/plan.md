# Plan: Recurring transfers: frontend

Issue: [442-recurring-transfers-frontend.md](../../issues/442-recurring-transfers-frontend.md)

## Overview
Add the **Scheduled transfers** screens of the bank module (list, new / edit form, detail with actions and occurrence history) in personal and organization contexts, plus the "Scheduled" marker on linked ledger rows. The work is all under `frontend/` and consumes the API already in `backend/src/bank/transfer-schedules/`.

Spec: [recurring transfers](docs/agents/specs/recurring-transfers/specs.md)
Spec revision: `sha256:5a6b3109e00046f197825b36f85dbd4cdfe55acf8ad537bccce240b46d5ee319`
The spec wins on technical detail; the issue on scope.

See [frontend.md](frontend.md) for the full plan.
