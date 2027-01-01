# Plan: Recurring transfers: split the implementation from the spec

Issue: [438-recurring-transfers-split-the-implementation-from-the-spec.md](../../issues/438-recurring-transfers-split-the-implementation-from-the-spec.md)

## Overview
Once the maintainer has split this issue into implementation sub-issues, mark the recurring-transfers
spec as `Implementing` in its hub and in the spec index. Documentation only.

## Context
Part of Epic #228. The spec is `Ready`; the fold issue is #428.

Spec: [recurring transfers](docs/agents/specs/recurring-transfers/specs.md)
Spec revision: `sha256:5a6b3109e00046f197825b36f85dbd4cdfe55acf8ad537bccce240b46d5ee319`
The spec wins on technical detail; the issue on scope.

**Precondition:** the maintainer has run `/arcanum-split-issue` on #438 (interactive) and the
implementation sub-issues exist. If they do not, stop without changing anything: the hub stays
`Ready` and no PR is opened.

## Implementation Steps

### Step 1 — Check the split
Confirm the implementation sub-issues of #438 exist, carry the same `**Spec hub:**` pointer, cover
every spec unit (or waive it explicitly), and block #428. The expected boundaries are in the issue.
Relies on: [specs.md](../../specs/recurring-transfers/specs.md)

### Step 2 — Move the spec to Implementing
Set `Status` to `Implementing` in the hub and in the spec's row of the spec index, in the same PR.
Relies on: [specs.md](../../specs.md#status)

## Files to Change
- `docs/agents/specs/recurring-transfers/specs.md` — `Status: Implementing`
- `docs/agents/specs.md` — Status column of the "Recurring transfers" row

## Notes
- The split skill never commits, so it produces no diff for this PR.
- A spec gap found by the split that cannot be implemented or waived means the split is declined and
  the status does not change.
