# Account eligibility

One pure function giving `account_archived`, `account_unavailable`, `currency_mismatch` or
`null` from a schedule and its two accounts (either may be missing). It gives `blocked_reason`
now and the sweep's `suppressed` reasons later.

Relies on:

- [Account changes](../../../specs/recurring-transfers/lifecycle.md#account-changes)
- [Responses](../../../specs/recurring-transfers/api-ui.md#responses)

## Files to Change

- `backend/src/bank/transfer-schedules/schedule-account-eligibility.ts` (new): checks the same
  owner, both accounts distinct, types from `TRANSFER_ACCOUNT_TYPES`, archive state and currency.
- `backend/tests/bank/transfer-schedules/schedule-account-eligibility.spec.ts` (new).
