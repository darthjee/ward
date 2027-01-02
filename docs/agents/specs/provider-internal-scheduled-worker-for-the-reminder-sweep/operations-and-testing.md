# Operations and testing

## Preconditions

Do not enable the worker until all of these hold and have been checked on the target runtime:

1. The backend process runs continuously (no sleep, no scale to zero), or a permanent worker
   process runs it.
2. Its clock is reliable and the 09:00 UTC schedule behaves as expected.
3. Deploy and restart behaviour is known. A restart across 09:00 UTC skips that day.
4. The operator can set the variables and read the backend logs.
5. Shutdown behaviour of the platform is known.
6. There is memory for the loaded Bank module.

The current Render deployment does not meet condition 1. If the target has a durable external
scheduler but no continuously running backend, keep the external scheduler.

## Rollout

1. Deploy with the worker disabled. Nothing changes: no background work, no memory cost.
2. Check the preconditions.
3. Set `WARD_REMINDER_SWEEP_WORKER_ENABLED=true` and `FRONTEND_BASE_URL`, with email enabled, and
   restart.
4. Keep the external scheduler running until a worker run has been seen in the logs.
5. Then remove the external **reminder** job. Keep the
   [scheduled-transfer job](../../deployment.md#scheduled-transfer-scheduler), which the worker
   does not replace.

To roll back, restore the external job (with the secret set) and disable the worker.

## Fallback and overlap

- The external scheduler and the manual route stay supported, during rollout and afterwards.
- Overlap with the worker is safe through the database claims, with the limits in
  [Overlap and guarantees](worker-contract.md#overlap-and-guarantees).
- The secret may stay set for manual runs, or be unset to turn the route off.
- Owners left over by the worker's single call can be handled by a manual call the same day,
  repeated while `has_more` is true, up to a fixed number of calls.

## Operational checks

- After the first 09:00 UTC with the worker enabled, the logs hold one run line. Its absence means
  the process was down or the flag was not exactly `true`.
- Watch for `reminder_worker_run_failed`, and for `has_more: true` day after day.
- `skipped_mail_disabled: true` means email is off and nothing was sent; in-app items are still created.
- Logs and any metrics carry only counts, duration and fixed error codes.

## Test matrix

| Area | Cases | Rules |
| --- | --- | --- |
| Configuration | Default off, exact `true`, base URL requirement, independence from the secret | [Configuration](configuration-and-lifecycle.md#configuration) |
| Scheduling | Daily 09:00 UTC, start before and after it, time zone independence | [Schedule](worker-contract.md#schedule-and-missed-runs) |
| Downtime | No startup or catch-up run, late timer runs once | [Schedule](worker-contract.md#schedule-and-missed-runs) |
| Laziness | Bank not loaded when disabled or before a due run | [Startup](configuration-and-lifecycle.md#startup-and-lazy-loading) |
| Invocation | Direct call, once per run, no HTTP, limits kept, mail-disabled email skip | [Invocation](worker-contract.md#invocation) |
| Failure and shutdown | Contained errors, safe logs, no retry, cancelled schedule | [Failure containment](configuration-and-lifecycle.md#failure-containment-and-logging) |
| Overlap | Worker, route and instances against MySQL | [Overlap](worker-contract.md#overlap-and-guarantees) |
| Regression | Sweep semantics, route secret and response, cache policy, stored rows, sensitive logging | [Preserved contract](worker-contract.md#preserved-contract) |

Backend tests, lint, type check and build run through Docker Compose. The existing reminder specs
keep passing without changes to their expectations.

## Reference

- [Issue #435](https://github.com/darthjee/ward/issues/435)
- [Deployment](https://github.com/darthjee/ward/blob/main/docs/agents/deployment.md#bill-reminder-scheduler)
- [Render deployment](https://github.com/darthjee/ward/blob/main/docs/agents/deployment/render.md)
- [Existing reminder tests](https://github.com/darthjee/ward/tree/main/backend/tests/bank/reminders)

## Required tests

The [test matrix](#test-matrix) is the acceptance list. Rollout steps and operational checks are
verified by the operator on the target runtime, not by automated tests.
