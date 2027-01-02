# Worker contract

## Support gate

The worker is supported only where the backend runs as a **continuously available process** (or a
permanent worker process running the backend).

| Infrastructure | Trigger |
| --- | --- |
| Continuously available backend or permanent worker | In-process worker, when enabled |
| Backend that can sleep, including the current Render deployment | External scheduler only |
| Durable external scheduler, but no continuously running backend | Keep the external scheduler |

The gate is the operator's [explicit flag](configuration-and-lifecycle.md#configuration) plus
these documented conditions. **The backend does not detect the hosting platform.** Enabling the
flag on a sleeping deployment is an operator error: a run is silently skipped whenever the process
is not running at 09:00 UTC.

## Schedule and missed runs

- One scheduled invocation per UTC day, at **09:00 UTC**. There is no setting for the time.
- The host time zone and daylight saving never move the run.
- The first run is the next 09:00 UTC after the process starts. A process started after 09:00 UTC
  waits for the next day.
- A process never runs the scheduled invocation twice for the same UTC day, including when its
  timer fires slightly early or late.
- **No catch-up.** Nothing runs at startup, and missed days are never replayed. If a running
  process is suspended and its pending run fires late, it runs once, never once per missed day.
  Eligibility is judged at the time of the run, so no stale reminder is sent.
- **No retry.** A failed run is not repeated inside the process. The next scheduled run follows
  the existing rules.
- The spec fixes this behaviour, not a scheduling library.

## Invocation

- The worker calls the existing sweep operation (`ReminderSweepService.sweep()`), reached through
  the same lazy loader the HTTP route uses.
- It never calls Ward's own HTTP endpoint, adds no queue, and bypasses no limit or eligibility
  rule. It needs neither the sweep secret nor a request, user or owner context.
- One scheduled run makes **exactly one** sweep call. It does **not** loop while `has_more` is
  true, unlike the external scheduler procedure.

Consequence of the single call: with more than 100 enabled preferences, or when the 500-attempt or
60-second bound is hit, the remaining owners wait for a later scheduled or manual call. Never-swept
owners and then the longest-unswept go first, so owners rotate across days. An owner who waits can
miss a reminder when an occurrence's nominal date passes first, most likely with the 3-day lead
window. A deployment near these bounds should keep an external scheduler that loops on `has_more`,
alongside or instead of the worker.

## Preserved contract

The sweep behaves exactly as described in
[Bank → Bills → Reminders](../../modules/bank/bills.md#reminders):

- At most 100 preferences with a channel to serve and not yet swept today, sent sequentially; no
  new delivery starts after 60 seconds, and email and in-app each stop at their own cap of 500.
- With email disabled the email channel reads and writes no delivery row; the in-app channel is
  still served.
- Results are counts only, and error codes are fixed.
- Reminders are personal opt-in only. Organizations and their members are not recipients.
- The Calendar is the only occurrence source and Mail the only sender.
- Eligibility, delivery identity, transaction and lease behaviour, the retry cap and the accepted
  duplicate after a crash between send and state update are unchanged.
- `POST /bank/reminders/sweep.json` keeps its route, secret check, request and response shape,
  uniform `404`, cache class `never` and invalidation of `/bank` only when it created an in-app
  item. A direct worker call passes no proxy, so it clears nothing; that gap is accepted.
- No preference or delivery row is migrated, rewritten or backfilled.

## Overlap and guarantees

The worker, the external scheduler, the manual route and several backend instances may overlap.
The existing database-backed claims and unique delivery identity are the **only** correctness
guard. Do not add in-memory duplicate prevention as a substitute, and do not rely on there being
one instance. **No exactly-once guarantee is made.** Overlapping calls may each count the same
owner as processed, so summed counts are not a count of distinct owners.

## Exclusions

No queue, distributed lock, leader election, event or listener, new module, new table, new route,
catch-up, setting for the run time, platform detection or change to the sweep. The
[scheduled-transfer sweep](../../modules/bank/transfer-schedules.md#sweep) is not covered and
still needs its external scheduler.

## Alternatives

| Alternative | Decision and reason |
| --- | --- |
| External scheduler only | Retained as the fallback wherever no permanent backend worker exists |
| Timer calling Ward's own HTTP route | Rejected: adds an unneeded secret and request-path dependency |
| Timer in every web instance | Accepted, only because database claims make overlap safe |
| Queue, distributed lock or leader election | Rejected: cost without better delivery guarantees for a small daily bounded sweep |
| Catch-up after downtime | Rejected: risks bursts of stale email |
| Load Bank at boot | Rejected: breaks laziness and the 512 MB memory budget |

## Reference

- [Issue #435](https://github.com/darthjee/ward/issues/435)
- [Bank: bill reminders](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/bills.md#reminders)
- [Calendar: reminder eligibility](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/bills/calendar.md#reminder-eligibility)
- [Sweep service](https://github.com/darthjee/ward/blob/main/backend/src/bank/reminders/reminder-sweep.service.ts)
- [Sweep loader](https://github.com/darthjee/ward/blob/main/backend/src/bank/reminders/reminder-sweep.loader.ts)

## Required tests

- With a controlled clock: a start before 09:00 UTC runs that day; a start at a later time waits
  for the next day; consecutive days run once each, whatever the host time zone.
- Nothing runs at startup or after simulated downtime; a late timer runs once.
- One run calls the sweep once, even when it returns `has_more: true`.
- A failed run is not repeated before the next day.
- No HTTP request is made, and the worker runs without a sweep secret.
- Overlapping worker, route and second-instance calls create no second delivery row (MySQL
  integration coverage).
