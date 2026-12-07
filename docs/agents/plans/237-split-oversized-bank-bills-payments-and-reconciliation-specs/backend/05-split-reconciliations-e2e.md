# Split reconciliations e2e spec
`reconciliations.e2e-spec.ts` (423 lines) has:
- setup, lines 1–37: the `DUPLICATE`/`DEADLOCK` constants, a `beforeAll` that also calls `seedOrgRoles`, and `api = () => reconciliationClient(app, orgId)`
- a `describe.each` block with start (7), edit (2), finish/cancel/undo (5), history and lookup (3), archived accounts (1), access (2), and a bare `it` "never puts a balance…"
- `roles (organization base path)`, lines 380–422: 2 its plus an `it.each` over `ORG_MEMBERS` / `UNIFORM_403`

Steps:
1. Keep in `reconciliations.e2e-spec.ts`: start, edit, finish/cancel/undo and the bare "never puts a balance" `it`, together with `DUPLICATE`/`DEADLOCK`. Target is about 250 lines.
2. Move to the new `reconciliations.access.e2e-spec.ts`: history and lookup, archived accounts and access (inside the same `describe.each`), plus the `roles (organization base path)` block. Keep `seedOrgRoles` in this file's `beforeAll`, and in the original file as well. Target is about 215 lines.

Reuse `support/reconciliation-e2e.ts` as it is. No new support file is needed.

## Files to Change
- `backend/src/bank/tests/reconciliations.e2e-spec.ts`: trimmed to the lifecycle cases (start, edit, finish, cancel, undo)
- `backend/src/bank/tests/reconciliations.access.e2e-spec.ts`: new; history/lookup, archived accounts, access and roles
