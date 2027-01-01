# Spec: provider-internal scheduled worker for the reminder sweep

- **Status:** Implementing
- **Origin:** #435
- **Folded by:** #455

An opt-in, in-process daily trigger for the existing bill-reminder sweep. Bank module only.

## Goal

Let Ward trigger bill-reminder delivery itself, without a manually provisioned external daily
scheduler, on infrastructure with a continuously available backend process or a permanent
scheduler. This spec is the one source of truth for the implementation issues: configuration,
supported deployments, schedule and lifecycle, invocation, operations and tests.

## Product decision

- The worker is only a **new trigger** for the existing sweep. Who is reminded, which occurrences
  qualify, how delivery is claimed and retried, and the per-call bounds do not change.
- It is **off by default** and enabled only by an explicit operator flag.
- It runs in the backend process, once per UTC day at 09:00 UTC, and calls the sweep service
  directly.
- The protected `POST /bank/reminders/sweep.json` route stays, unchanged.
- The current sleep-capable Render deployment keeps using the external scheduler.

## Scope

In scope: a default-off NestJS in-process UTC daily trigger, configuration validation and
documentation, the supported-deployment gate, lifecycle, error, shutdown and overlap behaviour,
Bank laziness, the preserved manual route and tests for these contracts.

Out of scope: enabling the worker on the current Render deployment; changing hosting
infrastructure; changing reminder preferences, recipients, eligibility, email content, retry
policy, delivery identity, API behaviour, database tables or sweep limits; adding a queue,
distributed lock, leader election, event or listener, or new module; any exactly-once guarantee;
catch-up or backfill; removing or changing the protected route or its secret.

## Parts

- [worker-contract.md](worker-contract.md): support gate, cadence, missed runs, invocation,
  preserved contract, overlap, exclusions and alternatives.
- [configuration-and-lifecycle.md](configuration-and-lifecycle.md): the setting, boot
  validation, lazy loading, shutdown, run bounds and failure containment.
- [operations-and-testing.md](operations-and-testing.md): preconditions, rollout, fallback,
  operational checks and the test matrix.

## Implementation sequencing

1. [#454](https://github.com/darthjee/ward/issues/454) creates the implementation issues from the
   Fold map below and sets this hub to `Implementing`.
2. Backend behaviour comes first: configuration and boot validation, then the worker, with their
   tests in the same change.
3. Operator documentation (`.env.dev.sample`,
   [environment variables](../../environment-variables.md), [deployment](../../deployment.md) and
   [bills](../../modules/bank/bills.md#reminders)) ships with the behaviour it describes, never
   before it.
4. [#455](https://github.com/darthjee/ward/issues/455) folds the spec after every implementation
   issue is closed.

Implementation may be built and merged while Ward is still on Render, because the worker is off
by default. **Enabling** it waits for the [preconditions](operations-and-testing.md#preconditions).

## Fold map

| Part / section | Destination |
| --- | --- |
| hub: Goal, Scope | `drop` (delivery framing) |
| hub: Product decision | `docs/agents/modules/bank/bills.md` |
| hub: Implementation sequencing | `drop` (delivery notes) |
| hub: Reference, Required tests | `drop` (delivery notes) |
| `worker-contract.md`: Support gate | `docs/agents/deployment.md` |
| `worker-contract.md`: Schedule and missed runs, Invocation, Overlap and guarantees, Alternatives | `docs/agents/modules/bank/bills.md` |
| `worker-contract.md`: Preserved contract | `drop` (already in the permanent docs) |
| `worker-contract.md`: Exclusions, Reference, Required tests | `drop` (delivery notes) |
| `configuration-and-lifecycle.md`: Configuration | `docs/agents/environment-variables.md` |
| `configuration-and-lifecycle.md`: Statements about an unset secret | `docs/agents/environment-variables.md` and `docs/agents/deployment.md` and `docs/agents/modules/bank/bills.md` |
| `configuration-and-lifecycle.md`: Startup and lazy loading, Shutdown, Run bounds, Failure containment and logging | `docs/agents/modules/bank/bills.md` |
| `configuration-and-lifecycle.md`: Reference, Required tests | `drop` (delivery notes) |
| `operations-and-testing.md`: Preconditions, Rollout, Fallback and overlap, Operational checks | `docs/agents/deployment.md` |
| `operations-and-testing.md`: Test matrix, Reference, Required tests | `drop` (delivery notes) |

## Reference

- [Issue #435](https://github.com/darthjee/ward/issues/435)
- [Generation issue #453](https://github.com/darthjee/ward/issues/453)
- [Split issue #454](https://github.com/darthjee/ward/issues/454)
- [Fold issue #455](https://github.com/darthjee/ward/issues/455)
- [Bank: bill reminders](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/bills.md#reminders)
- [Deployment: bill reminder scheduler](https://github.com/darthjee/ward/blob/main/docs/agents/deployment.md#bill-reminder-scheduler)
- [Environment variables](https://github.com/darthjee/ward/blob/main/docs/agents/environment-variables.md)

## Required tests

See the [test matrix](operations-and-testing.md#test-matrix).
