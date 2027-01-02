# Plan: Deliver bill reminders to the in-app inbox from the sweep

Issue: [466_deliver-bill-reminders-to-the-in-app-inbox-from-the-sweep.md](../../issues/466-deliver-bill-reminders-to-the-in-app-inbox-from-the-sweep.md)

## Overview
The existing reminder sweep serves a second channel, the in-app inbox, independent of email.
The backend implements it and the architect corrects the documentation it makes false.

Spec: [In-app notification center delivery of bill reminders](docs/agents/specs/in-app-notification-center-delivery-of-bill-reminders/specs.md)

## Agents involved

- [backend](backend.md)
- [architect](architect.md)

## Shared contracts

- Sweep response: `{ processed, sent, failed, skipped_mail_disabled, has_more, in_app_created, in_app_failed }`.
- The sweep invalidates `/bank` only when `in_app_created > 0`.
- `skipped_mail_disabled` means only that the email channel was skipped.
- In-app cap: 500 created plus failed items per call, independent of the email cap of 500.
