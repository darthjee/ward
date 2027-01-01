# Sweep secret, config and guard

`buildTransferSweepConfig` reads `WARD_TRANSFER_SWEEP_SECRET` (blank is `null`, off) and fails boot
when it is shorter than 32 characters or equals the trimmed `WARD_REMINDER_SWEEP_SECRET`. No
message holds a secret. `BankConfigModule` provides and exports it as `TRANSFER_SWEEP_CONFIG`, so
it is validated at boot.

Move the constant-time header comparison out of `ReminderSweepGuard` into a shared helper, and add
`TransferScheduleSweepGuard` on top of it (same header, uniform `404`).

Relies on: [secret](../../../specs/recurring-transfers/security-operations.md#secret).

## Files to Change

- `backend/src/bank/transfer-schedules/transfer-sweep.config.ts` (new)
- `backend/src/bank/transfer-schedules/transfer-schedule-sweep.guard.ts` (new)
- `backend/src/bank/sweep-secret.ts` (new)
- `backend/src/bank/reminders/reminder-sweep.guard.ts`
- `backend/src/bank/bank-config.module.ts`
- `backend/tests/bank/transfer-schedules/transfer-sweep.config.spec.ts` (new)
- `backend/tests/bank/transfer-schedules/transfer-schedule-sweep.guard.spec.ts` (new)
