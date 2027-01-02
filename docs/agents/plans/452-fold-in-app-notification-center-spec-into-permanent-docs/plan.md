# Plan: Fold in-app notification-center spec into permanent docs

Issue: [452-fold-in-app-notification-center-spec-into-permanent-docs.md](../../issues/452-fold-in-app-notification-center-spec-into-permanent-docs.md)

## Overview
Documentation-only fold of the #434 spec into the permanent docs, then removal of the spec.

## Context
The implementation issues (#465 to #468) are merged and the `spec_fold_check` preflight passes.

Spec: [in-app notification center delivery of bill reminders](docs/agents/specs/in-app-notification-center-delivery-of-bill-reminders/specs.md)
Spec revision: `sha256:2b0a0193836638c715ad4ffe1ab923bec70ede953bb099af3b85efca5fb70b2e`
The spec wins on technical detail; the issue on scope.

## Implementation Steps

### Step 1 — Write the Fold map destinations
Run the preflight again, check the spec against the merged code (the code wins), and merge the
content into each destination in present tense, each section with its provenance footer. Keep
existing headings and earlier footers, and replace every link into the removed directory.
Relies on: [Fold map](../../specs/in-app-notification-center-delivery-of-bill-reminders/specs.md#fold-map)

### Step 2 — Remove the spec and verify
Delete the spec directory, move its row in `docs/agents/specs.md` to Completed specs, then run
`spec_fold_check --verify` and check relative links in `docs/agents/`.

## Files to Change
- `docs/agents/modules/bank/bills.md`
- `docs/agents/modules/bank/bills/calendar.md`
- `docs/agents/modules/bank/ui.md`
- `docs/agents/modules/auth.md`
- `docs/agents/modules/mail.md`
- `docs/agents/backend/routes/bank.md`
- `docs/agents/architecture/caching.md`
- `docs/agents/deployment.md`
- `docs/agents/specs.md`
- `docs/agents/specs/in-app-notification-center-delivery-of-bill-reminders/` (removed)
