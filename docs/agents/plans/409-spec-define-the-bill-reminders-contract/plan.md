# Plan: Spec: define the bill-reminders contract

Issue: [409-spec-define-the-bill-reminders-contract.md](../../issues/409-spec-define-the-bill-reminders-contract.md)

## Overview
Docs only. Write the pipeline spec `docs/agents/specs/bill-reminders/` (hub and five parts) and index it as `Ready` in `docs/agents/specs.md`.

## Context
Epic #99. The spec is the one contract for #410 (backend) and #411 (frontend); #412 folds it. No enhancement issue is open, so the merged spec is `Ready`.

## Implementation Steps

### Step 1 — Write the spec and index it
Turn the issue into the hub, model, delivery, API/UI, security/operations and testing parts, checked against the current code. Settle the gaps the issue leaves: nullable `source_bill_id` in the unique key, one reminder per occurrence across lead windows, paging across sweep invocations, retry pacing and recipient data in `MailService` logs.

## Files to Change
- `docs/agents/specs/bill-reminders/{README,model,delivery,api-ui,security-operations,testing}.md` — new spec.
- `docs/agents/specs.md` — Active specs row.

## Notes
- The Fold map follows the destinations listed in #412.
