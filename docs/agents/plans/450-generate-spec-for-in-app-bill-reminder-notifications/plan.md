# Plan: Generate spec for in-app bill-reminder notifications

Issue: [450-generate-spec-for-in-app-bill-reminder-notifications.md](../../issues/450-generate-spec-for-in-app-bill-reminder-notifications.md)

## Overview
Documentation only: create the pipeline spec hub and its concern-based parts for the in-app
bill-reminder inbox, and add its row to `docs/agents/specs.md`.

## Context
This issue is the spec generation issue (label `Spec Generation`), so the hub it points at does
not exist yet. The owner answered "Create the hub as part of this issue". Product constraints
come from #434, the issue body and the permanent bill-reminder docs.

## Implementation Steps

### Step 1 — Write the hub and parts
Under `docs/agents/specs/in-app-notification-center-delivery-of-bill-reminders/`: `specs.md`
(hub fields `Status: Ready`, `Origin: #434`, `Folded by: #452`, `## Parts`, `## Fold map`) and
parts for product behaviour, preference and data model, delivery and sweep, API and security,
and frontend. Every file ends with Reference and Required tests sections.

### Step 2 — Index the spec
Add the hub's row to the Active specs table of `docs/agents/specs.md` with status `Ready`.

## Files to Change
- `docs/agents/specs/in-app-notification-center-delivery-of-bill-reminders/` — new hub and parts
- `docs/agents/specs.md` — new Active specs row

## Notes
- planned without the declared spec at `docs/agents/specs/in-app-notification-center-delivery-of-bill-reminders/specs.md` by user choice in discuss-issue
- No backend, frontend or permanent-doc changes; the fold is #452.
