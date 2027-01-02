# Backend Plan: Deliver bill reminders to the in-app inbox from the sweep

Main plan: [plan.md](plan.md)

## Shared contracts

As in [plan.md](plan.md#shared-contracts).

Spec: [In-app notification center delivery of bill reminders](docs/agents/specs/in-app-notification-center-delivery-of-bill-reminders/specs.md)

## Implementation Steps

### Step 1 — Two-channel sweep
Owner selection, in-app pass before email pass, one short transaction per item under the
preference lock, snapshot, failure isolation, separate cap, owner marking, `has_more`, counts,
logging and conditional `/bank` invalidation; register the notification entity in the sweep module.
Relies on: delivery.md, product.md, api.md (Cache), model.md.

### Step 2 — Tests
Every item under "Required tests" of delivery.md and product.md, plus sweep invalidation (api.md),
in `backend/tests/bank/reminders/`, with the concurrent case against MySQL. Update specs that assert
the old response shape, the mail-disabled no-op or the lack of invalidation.

## Files to Change
- `backend/src/bank/reminders/` — sweep service, loader, controller, module, delivery service
- `backend/tests/bank/reminders/` — unit, e2e and integration specs

## CI Checks
- `backend`: lint, unit/e2e and MySQL integration tests, through `docker-compose run`

## Notes
- No migration, dependency, setting, trigger or raised limit. Auth and Mail code unchanged.
