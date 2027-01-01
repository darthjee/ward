# Architect Plan: Investment valuation history: rename the spec hub and mark it Implementing

Main plan: [plan.md](plan.md)

## Implementation Steps

### Step 1 — Rename the hub and update the index
`git mv` the hub `README.md` to `specs.md`, set its `Status` to `Implementing`, and point the
Active specs row directly at `specs.md` with status `Implementing`. Check that the spec parts
hold no link to the old path and that their links still resolve.

### Step 2 — Edit the body of #429
Point the "the pipeline spec" link and the Fold map link at `specs.md`, and name `specs.md` in
the provenance footer. Leave `## Blocking questions` and the labels untouched.

## Files to Change
- `docs/agents/specs/investment-valuation-history/README.md` — renamed to `specs.md`, status updated
- `docs/agents/specs.md` — Active specs row link and status

## Notes
- The Conventions wording about `README.md` in `docs/agents/specs.md` is left as is (follow-up).
