# Architect Plan: Move Core and Mail test support into backend/tests/support

Main plan: [plan.md](plan.md)

## Shared contracts

The backend agent moves the files in parallel to these paths:

- `backend/tests/support/core/console-spies.ts`
- `backend/tests/support/core/route-discovery.ts`
- `backend/tests/support/mail/mail-service-setup.ts`
- `backend/tests/support/mail/mail.fixtures.ts`

Do not edit `backend/`. Commit only after the backend commit is on the branch, and stage only the files listed here: `git mv` stages the backend changes at once, so an earlier commit would include them.

## Implementation Steps

### Step 1 — Document the convention

- **`docs/agents/contributing.md`**, under "Tests mirror the source":
  - In "Several specs for one source file", change "Shared helpers stay in `support/`" to say they go to `tests/support/<module>/`. Keep "even when only one source file's specs use them".
  - Replace the "Root and `support/`" bullet with two rules:
    - **Root:** module-level and cross-concern specs stay at the module's test root.
    - **Support code:** shared fixtures, harnesses and doubles live in `tests/support/<module>/`, never between the specs. A large module may group them by concern, as Bank does (keep the link to `modules/bank.md#tests`); small ones stay flat. Files there carry no `test-support` suffix, because the folder already says it.
  - End the support rule with a transition note: Database, Auth and Bank are still being moved (Epic #363), and until then their support files stay in `tests/<module>/`. The last sub-issue (Bank) removes the note.
- **`docs/agents/folder-structure.md`**, `tests/` row: specs have one folder per module (`tests/<module>/`), mirroring `src/`; support code is in `tests/support/<module>/`. Keep the part about `dist/` and the production image.
- **`docs/agents/architecture/backend.md`**: change only the sentence "Specs and test support live in `backend/tests/<module>/`, mirroring the source tree". Specs live there; test support lives in `backend/tests/support/<module>/`. Leave the file's other `support/` mentions to the Database and Auth sub-issues.
- **`.claude/agents/backend.md`** and **`.github/agents/backend.agent.md`**, scope list: keep `backend/tests/<module>/` for the specs, and add `backend/tests/support/<module>/` for their support files. Keep the "(see "Tests (Jest)")" reference in the first one.

### Step 2 — Update the old paths

- `docs/agents/modules/mail.md`, "Testing": `backend/tests/mail/support/` becomes `backend/tests/support/mail/`.
- `docs/agents/modules/auth/organizations/owner-context.md`, "Coverage spec": `tests/core/support/route-discovery.ts` becomes `tests/support/core/route-discovery.ts`.

**Verify:** this search finds nothing:

```bash
grep -rnE "(core|mail)/support|console-spies\.test-support" docs/agents .claude/agents .github/agents --exclude-dir=issues --exclude-dir=plans
```

## Files to Change
- `docs/agents/contributing.md` — the support rule, the shared-helpers sentence and the transition note
- `docs/agents/folder-structure.md` — the `tests/` row
- `docs/agents/architecture/backend.md` — one sentence
- `.claude/agents/backend.md` — scope list
- `.github/agents/backend.agent.md` — scope list
- `docs/agents/modules/mail.md` — one path
- `docs/agents/modules/auth/organizations/owner-context.md` — one path

## Notes
- No CI job covers these files.
- `docs/agents/modules/auth.md`, `docs/agents/modules/bank.md` and `docs/agents/architecture/modular-pattern.md` describe files that have not moved yet. Leave them alone.
- `AGENTS.md` only says where specs live, which stays true.
