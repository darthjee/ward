# Plan: Recurring transfers: schedule model and API

Issue: [440-recurring-transfers-schedule-model-and-api.md](../../issues/440-recurring-transfers-schedule-model-and-api.md)

## Overview

The data model and owner-scoped API of transfer schedules, inside the lazy `bank` module. It
generates no transfer pair by itself: the sweep (#441) and the frontend build on it.

Spec: [recurring transfers](docs/agents/specs/recurring-transfers/specs.md)
Spec revision: `sha256:5a6b3109e00046f197825b36f85dbd4cdfe55acf8ad537bccce240b46d5ee319`
The spec wins on technical detail; the issue on scope.

See [backend.md](backend.md) for the full plan.
