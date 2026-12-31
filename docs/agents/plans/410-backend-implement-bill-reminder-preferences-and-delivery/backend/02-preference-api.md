# Preference API

Relies on [api-ui.md](../../../specs/bill-reminders/api-ui.md) (API contract, Required tests),
[model.md](../../../specs/bill-reminders/model.md) (Preference model) and
[security-operations.md](../../../specs/bill-reminders/security-operations.md) (Ownership, caching).

- `@OwnerScopedController('bank')` with `GET reminders.json` and `PATCH reminders.json`. GET inherits
  `user-scoped`. PATCH declares `@CachePolicy(CacheClass.Never)` and `@MinOrgRole(OrgRole.USER)`,
  and keeps the inherited owner invalidation (`/bank`).
- A `PersonalOnlyGuard` on the controller (`@UseGuards`) throws `ownerNotFound()` when
  `request.ownerContext.kind` is `organization`. It runs after the global guards and before pipes,
  so members get `404` even with an invalid body.
- DTO: `enabled` and `lead_days` validated only when `!== undefined` (`@ValidateIf`, not
  `@IsOptional`, which lets `null` through), `@IsBoolean`, `@IsIn([3, 7, 14])`. Reject an empty body
  with `400 VALIDATION_FAILED`.
- Service: a missing row reads as `{ enabled: false, lead_days: 3 }` and GET never writes. PATCH
  keeps absent fields, creates the row when missing (on `ER_DUP_ENTRY`, re-read and update) and sets
  `last_swept_at = null`. The response holds only `enabled` and `lead_days`.

## Files to Change

- `backend/src/bank/reminders/reminders.controller.ts` (new): follow
  `categories/categories.controller.ts` (`@StrictBody`, `BankModuleLoader`).
- `backend/src/bank/reminders/reminder-preference.service.ts`,
  `backend/src/bank/reminders/dto/update-reminder-preference.dto.ts`,
  `backend/src/bank/reminders/personal-only.guard.ts` (new).
- `backend/src/bank/bank-routes.module.ts` (controller), `bank.module.ts` (provider, export,
  re-export), `bank-module.loader.ts` (`BankServices.reminders`).
- `backend/src/bank/mysql-errors.ts`: reuse `isMysqlError`.
- `backend/tests/support/core/route-discovery.ts`: add `RemindersController` to `KNOWN_CONTROLLERS`.
- `backend/tests/bank/reminders/` (new): service unit spec and e2e spec (defaults, partial PATCH,
  every invalid body, organization `404` for member and non-member, cache and invalidation
  headers, owner isolation).
