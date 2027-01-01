# Plan: Spec: define the recurring-transfer contract

Issue: [427-spec-define-the-recurring-transfer-contract.md](../../issues/427-spec-define-the-recurring-transfer-contract.md)

## Overview
Write the pipeline spec of recurring transfers (hub and concern parts) and list it as `Ready`.
Documentation only.

## Context
Epic #228 is the source material; the issue's Solution section settles the open choices. The
contract must stay compatible with the existing transfer writer, pair rules, recurrence helper,
bill-reminder sweep convention and cache invalidation.

## Implementation Steps

### Step 1 — Write the spec
Hub `specs.md` (`Origin: #228`, `Folded by: #428`, Parts, Fold map, Future epics) and the parts
`model.md`, `recurrence.md`, `lifecycle.md`, `api-ui.md`, `execution.md`,
`security-operations.md` and `testing.md`, each ending with Reference and Required tests.

### Step 2 — Index and review
Add the Active specs row and check the contract against the code it builds on.

## Files to Change
- `docs/agents/specs/recurring-transfers/` — new spec
- `docs/agents/specs.md` — index row

## Notes
- No production code, migration, route or implementation issue.
