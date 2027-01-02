# Plan: Add the reminder-notification list and mark-read routes

Issue: [467-add-the-reminder-notification-list-and-mark-read-routes.md](../../issues/467-add-the-reminder-notification-list-and-mark-read-routes.md)

## Overview
Backend Bank module only: two personal routes over the existing `bank_reminder_notifications`
table, one to list the caller's inbox (50 per page, newest first) and one to mark an item read,
with their tests. No migration, frontend, proxy, Navi or sweep change.

Spec: [in-app notification center delivery of bill reminders](docs/agents/specs/in-app-notification-center-delivery-of-bill-reminders/specs.md)
Spec revision: `sha256:2b0a0193836638c715ad4ffe1ab923bec70ede953bb099af3b85efca5fb70b2e`
The spec wins on technical detail; the issue on scope.

See [backend.md](backend.md) for the full plan.
