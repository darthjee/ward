# Plan: Spec: define the per-transaction bill link contract

Issue: [406_spec-define-the-per-transaction-bill-link-contract.md](../../issues/406-spec-define-the-per-transaction-bill-link-contract.md)

## Overview

Docs only, owned by the architect: write the per-transaction bill link spec and index it.

## Context

#405 and #407 build against this contract. Backend exploration and a data-access review check it
against the code.

## Implementation Steps

### Step 1 — Write the spec

Hub and parts under `docs/agents/specs/per-transaction-bill-link/`. Where the issue and the code
differ (card statement rows, one-off due dates, no transaction GET route, deletable charge rows),
the spec records what the code does, without changing the issue's scope.

### Step 2 — Index it

Add the row under Active specs in `docs/agents/specs.md`, Status `Ready`.

## Files to Change

- `docs/agents/specs/per-transaction-bill-link/*.md` — the spec
- `docs/agents/specs.md` — index row
