# architect Plan: Release script

Main plan: [plan.md](plan.md)

## Shared contracts

See [plan.md](plan.md#shared-contracts).

## Implementation Steps

### Step 1 — Release runbook and references
After infra is done, write the runbook from the real scripts: usage, stages, exit codes, recovering a stopped run, manual release, tests. Link it and update the CI and folder tables.

## Files to Change
- `docs/agents/deployment/release.md` — new runbook.
- `docs/agents/deployment.md`, `docs/agents/index.md` — links.
- `docs/agents/folder-structure.md`, `docs/agents/architecture/infra.md`, `docs/agents/contributing.md` — scripts, service and CI job.
- `README.md` — short Releasing section.
