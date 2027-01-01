# Plan: Generate provider-internal reminder worker spec

Issue: [453-generate-provider-internal-reminder-worker-spec.md](../../issues/453-generate-provider-internal-reminder-worker-spec.md)

## Overview
Write the pipeline spec hub and its three parts for the provider-internal reminder-sweep worker
of #435, and index it in `docs/agents/specs.md`. Documentation only, owned by the architect.

## Context
The hub does not exist yet: producing it is this issue's deliverable. The decisions are listed in
the issue file and in #435. The spec is what #454 splits into implementation issues and what #455
folds into the permanent docs.

## Implementation Steps

### Step 1 — Write the hub and parts
Under `docs/agents/specs/provider-internal-scheduled-worker-for-the-reminder-sweep/`, write
`specs.md` (pipeline hub fields, goal, product decision, scope, parts, sequencing, Fold map,
Reference, Required tests), `worker-contract.md`, `configuration-and-lifecycle.md` and
`operations-and-testing.md`. Check every statement about current behaviour against
`backend/src/bank/reminders/`, `backend/src/bank/bank-config.module.ts` and the permanent docs.

### Step 2 — Index the spec
Add the `Ready` row to the Active specs table of `docs/agents/specs.md`.

## Files to Change
- `docs/agents/specs/provider-internal-scheduled-worker-for-the-reminder-sweep/specs.md` — new hub
- `docs/agents/specs/provider-internal-scheduled-worker-for-the-reminder-sweep/worker-contract.md` — new part
- `docs/agents/specs/provider-internal-scheduled-worker-for-the-reminder-sweep/configuration-and-lifecycle.md` — new part
- `docs/agents/specs/provider-internal-scheduled-worker-for-the-reminder-sweep/operations-and-testing.md` — new part
- `docs/agents/specs.md` — index row

## Notes
- No permanent doc, code or configuration file changes in this issue.
