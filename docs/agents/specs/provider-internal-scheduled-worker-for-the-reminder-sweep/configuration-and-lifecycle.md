# Configuration and lifecycle

## Configuration

| Variable | Rule |
| --- | --- |
| `WARD_REMINDER_SWEEP_WORKER_ENABLED` | Optional. Enables the worker only when the value is exactly `true`. Missing, blank or any other value (`TRUE`, `1`, `yes`) leaves it disabled and never fails boot |
| `WARD_REMINDER_SWEEP_SECRET` | Unchanged. Exclusively authorises the HTTP route. It neither enables nor is required by the worker |
| `FRONTEND_BASE_URL` | Now also required when the worker is enabled, because reminder mails build their links from it |

- Resolved once at boot, with the other reminder configuration. A change needs a restart.
- An enabled worker with a blank `FRONTEND_BASE_URL` **fails boot**. The error names the variables
  and never holds a secret.
- The existing secret rules are unchanged: a set secret shorter than 32 characters, or set while
  `FRONTEND_BASE_URL` is blank, fails boot.
- Email disabled with the worker enabled is valid: the worker is scheduled and each run serves
  only the sweep's in-app channel.
- Implementation documents the variable in `.env.dev.sample` (left disabled) and in
  [environment variables](../../environment-variables.md).

The two triggers are independent:

| Worker | Secret | Result |
| --- | --- | --- |
| disabled | unset | Reminders are never sent |
| disabled | set | Route only (external or manual trigger) |
| enabled | unset | Worker only; the route answers `404` |
| enabled | set | Both |

## Statements about an unset secret

The permanent docs and `.env.dev.sample` say that an unset secret turns reminders off, and that
Ward runs no reminder timer. Both are true **only while the worker is disabled**. The change that
adds the worker must say so wherever they appear: the environment variable row, the
[scheduler procedure](../../deployment.md#bill-reminder-scheduler), the
[sweep description](../../modules/bank/bills.md#sweep) and the sample file. The bills list of
deferred concerns drops the worker.

## Startup and lazy loading

- Disabled: no timer is scheduled and Bank is neither loaded nor imported.
- Enabled: startup only schedules the next run. It does not load Bank, run a sweep or wait for
  anything.
- When a run is due, the worker loads the lazy sweep module, which brings in Bank. It stays loaded
  until the process restarts, so an enabled deployment must have memory for it after the first
  run, within the 512 MB budget if that is its limit.
- The resident part stays small: the schedule and its configuration. It imports no sweep or Bank
  service statically (types only), and it adds no feature module.

## Shutdown

- Closing the application cancels the pending schedule and starts no new run.
- There is no new drain or wait mechanism. A run in progress may finish if the process lives long
  enough. An interrupted one relies on the existing lease and retry rules: an unfinished owner is
  not marked as swept, and a delivery left `sending` can be reclaimed after 30 minutes by a later
  call. Since there is no catch-up, that call may be the next day's.
- The backend enables no signal shutdown hooks today. This spec does not require enabling them: a
  terminated process loses its timer anyway.

## Run bounds

The sweep's own bounds apply and are not widened: 100 preferences, 500 attempts and 60 seconds,
with sequential sends. The 60 seconds bound when attempts may **start**, so a run can end slightly
later. The worker adds no timeout of its own.

## Failure containment and logging

- Any failure of a scheduled run, including loading the module or a database error, is caught.
  It never becomes an unhandled rejection, never stops the web server and never stops later runs.
- One owner's failure keeps the existing behaviour: logged, that owner marked as swept, the sweep
  continues.
- A boot configuration error is not contained: it fails boot, as above.
- Each finished run logs one line with the sweep's result fields and the duration. Each failed run
  logs one line with the duration and the fixed error code `reminder_worker_run_failed`.
- The worker's lines hold **only** counts (and the result's two flags), duration and fixed error
  codes: never error messages or stacks, email addresses, bill names or notes, financial
  identifiers, credentials or secrets. The sweep service's existing log lines are unchanged.

## Reference

- [Issue #435](https://github.com/darthjee/ward/issues/435)
- [Environment variables](https://github.com/darthjee/ward/blob/main/docs/agents/environment-variables.md)
- [Reminder configuration](https://github.com/darthjee/ward/blob/main/backend/src/bank/reminders/reminder.config.ts)
- [Bank configuration module](https://github.com/darthjee/ward/blob/main/backend/src/bank/bank-config.module.ts)
- [Lazy module loader](https://github.com/darthjee/ward/blob/main/backend/src/core/lazy-module-loader.service.ts)
- [Modular pattern](https://github.com/darthjee/ward/blob/main/docs/agents/architecture/modular-pattern.md)

## Required tests

- Missing, blank, `false`, `TRUE`, `1` and padded values schedule nothing; `true` schedules.
- Enabled with a blank `FRONTEND_BASE_URL` fails boot; enabled without a secret boots; disabled
  with both blank boots.
- Disabled: Bank is not loaded, at startup or after the scheduled time. Enabled: not loaded before
  the first due run, loaded and invoked at it.
- Closing the application before a run prevents it.
- A rejected sweep and a failed module load are contained, logged with the fixed code and followed
  by the next day's run.
- Log lines hold no error message or personal data, even when the error's message does.
