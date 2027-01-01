# Plan: Spec: define the investment valuation history contract

Issue: [430-spec-define-the-investment-valuation-history-contract.md](../../issues/430-spec-define-the-investment-valuation-history-contract.md)

## Overview
Write the pipeline spec at `docs/agents/specs/investment-valuation-history/` and index it in
`docs/agents/specs.md` as `Ready`. Documentation only.

## Context
Epic #92 holds the agreed product decisions; the issue's Solution and Autonomous decisions settle
the remaining contract points. Backend and frontend implementation issues are created later, and
#429 folds the spec.

## Implementation Steps

### Step 1 — Write the hub and parts
Write `README.md` (Status `Ready`, Origin #92, Folded by #429, Parts, Fold map, Future epics) and
`model.md`, `history-and-returns.md`, `api.md`, `ui.md`, `security.md` and `testing.md`, each
with Reference and Required tests sections. Check every reference against the current backend and
frontend code.

### Step 2 — Index and review
Add the Active specs row to `docs/agents/specs.md`. Have backend, frontend, data-access and
security review the contract, and apply their findings.

## Files to Change
- `docs/agents/specs/investment-valuation-history/*.md` — new spec hub and parts.
- `docs/agents/specs.md` — Active specs row.

## Notes
- No production code, migration or implementation issue.
- Path destinations in the Fold map must start with `docs/agents/`.
