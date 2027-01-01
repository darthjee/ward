# Plan: Split reminder worker implementation from the ready spec

Issue: [454-split-reminder-worker-implementation-from-the-ready-spec.md](../../issues/454-split-reminder-worker-implementation-from-the-ready-spec.md)

## Overview
Create the one implementation issue for the reminder sweep worker from the Ready spec, make the
fold issue #455 depend on it, and mark the spec `Implementing`.

## Context
The hub is `Ready`, #453 is closed, no enhancement issue for this spec is open, and the Fold map is
complete. This is cross-cutting work owned by the architect; no application code changes.

Spec: [provider-internal scheduled worker for the reminder sweep](docs/agents/specs/provider-internal-scheduled-worker-for-the-reminder-sweep/specs.md)
Spec revision: `sha256:b8f0eeee607c1d38a546f0f18d78e1a135e99a63f0fd03cca818d60f45c7944d`
The spec wins on technical detail; the issue on scope.

## Implementation Steps

### Step 1 — Create the implementation issue and link dependencies
Create one issue as a sub-issue of #454, labelled `Spec Implementation`, carrying the spec pointer,
the `Implements` links, code, documentation, tests, the `security` review and its dependencies.
Record it as blocked by #454 and as a blocker of #455, and name it in the `Dependencies` section of
#455, keeping its spec pointer.
Relies on: [specs.md](../../specs/provider-internal-scheduled-worker-for-the-reminder-sweep/specs.md#fold-map)

### Step 2 — Mark the spec Implementing
Set the hub's `Status` and the spec's row in `docs/agents/specs.md` to `Implementing`.
Relies on: [specs.md](../../specs/provider-internal-scheduled-worker-for-the-reminder-sweep/specs.md#implementation-sequencing)

## Files to Change
- `docs/agents/specs/provider-internal-scheduled-worker-for-the-reminder-sweep/specs.md` — status
- `docs/agents/specs.md` — status column of the spec's row

## Notes
- The implementation issue may be merged while Ward is on Render; only enabling the worker waits.
