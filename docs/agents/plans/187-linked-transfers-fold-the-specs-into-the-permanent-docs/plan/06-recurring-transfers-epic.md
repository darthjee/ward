# Recurring-transfers follow-up epic

Open a GitHub issue with `gh issue create` (label it as an epic the way the other follow-up
epics such as #175–#177 are labelled; check with `gh issue view 175 --json labels`). Title:
"Recurring / scheduled transfers". Body: short description (a transfer that repeats on a
schedule, e.g. a monthly savings top-up), origin (left out of scope by #86, folded by #187),
the decisions it must respect (same owner, no `provider_expense`, one currency, the link model
and pair rules on `docs/agents/modules/bank/transfers.md`), and the likely overlap with the
bills calendar / recurrence rules (`docs/agents/modules/bank/bills/calendar.md`).

Then link the new issue number from the *Deferred* section of `modules/bank/transfers.md` and
use it in step 07's specs row.

## Files to Change

- `docs/agents/modules/bank/transfers.md` — Deferred link with the new issue number.
