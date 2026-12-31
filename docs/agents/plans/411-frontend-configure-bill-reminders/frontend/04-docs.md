# Permanent docs

Covers the last acceptance criterion. These files are outside `frontend/`, so the coordinating
agent may need to apply this step.

- `docs/agents/modules/auth.md` (the spec's fold destination for the UI contract): add a short
  "My Account: Bill Reminders" section stating the route `#/account/my-account`, the two settings and
  their values, the separate Save, personal-only scope (no organization control or recipients),
  no delivery status or promise, with a link to the routes in
  `backend/routes/bank.md#bill-reminders`.
- `docs/agents/modules/bank/bills.md`, "Reminders": add one line linking to that section.
- `docs/agents/architecture/frontend.md`: list `BillReminderSettings` under `accounts/pages/` and
  the reminder calls of `BankClient`.

## Files to Change

- `docs/agents/modules/auth.md`
- `docs/agents/modules/bank/bills.md`
- `docs/agents/architecture/frontend.md`
