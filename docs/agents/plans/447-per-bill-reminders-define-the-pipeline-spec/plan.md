# Plan: Per-bill reminders — define the pipeline spec

Issue: [447-per-bill-reminders-define-the-pipeline-spec.md](../../issues/447-per-bill-reminders-define-the-pipeline-spec.md)

## Overview
Write the pipeline spec for per-bill reminder choices (epic #433) and list it in the Active specs
index. Documentation only.

## Context
Epic #433 settles the behaviour. The spec fixes the shared contracts so that implementation
issues can be written without inventing product behaviour. Fold issue: #446. Owner: `architect`.

## Implementation Steps

### Step 1 — Write the spec
Create `docs/agents/specs/per-bill-reminder-choices/` with the hub `specs.md` (`Status: Ready`,
`Origin: #433`, `Folded by: #446`, Parts, Fold map) and the parts `model.md`, `api.md`,
`delivery.md` and `ui.md`. Every file ends with `Reference` (GitHub web URLs only) and
`Required tests`.

### Step 2 — Index the spec
Add the `Ready` row to the Active specs table in `docs/agents/specs.md`, then check that links
resolve and the Fold map covers every hub section and part.

## Files to Change
- `docs/agents/specs/per-bill-reminder-choices/` — new hub and four parts
- `docs/agents/specs.md` — Active specs row

## Notes
- No code and no permanent-doc changes; those belong to implementation and to #446.
