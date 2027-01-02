# Architect Plan: Deliver bill reminders to the in-app inbox from the sweep

Main plan: [plan.md](plan.md)

## Shared contracts

As in [plan.md](plan.md#shared-contracts).

Spec: [In-app notification center delivery of bill reminders](docs/agents/specs/in-app-notification-center-delivery-of-bill-reminders/specs.md)

## Implementation Steps

### Step 1 — Correct the statements the change makes false
"Email disabled means the sweep reads and writes nothing" now holds for the email channel only, and
the sweep now invalidates `/bank` when it creates items. In deployment.md, also drop the external
`/api` prefix claim and say to call the sweep through the proxy.

## Files to Change
- `docs/agents/modules/bank/bills.md`
- `docs/agents/modules/mail.md`
- `docs/agents/deployment.md`
- `docs/agents/backend/routes/bank.md`
- `docs/agents/architecture/caching.md`
- `docs/agents/specs/provider-internal-scheduled-worker-for-the-reminder-sweep/`
- any other place found by search

## Notes
- Folding the rest of the spec stays with #452.
