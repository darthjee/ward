# Backend Plan: Add the reminder-notification list and mark-read routes

Main plan: [plan.md](plan.md)

## Overview
Add `GET <base>/reminder-notifications.json?page=` and
`PATCH <base>/reminder-notifications/:id.json` to the lazy Bank module, following the existing
reminder preference routes (thin controller, `BankModuleLoader`, service in `BankModule`).

## Context

Spec: [in-app notification center delivery of bill reminders](docs/agents/specs/in-app-notification-center-delivery-of-bill-reminders/specs.md)
Spec revision: `sha256:2b0a0193836638c715ad4ffe1ab923bec70ede953bb099af3b85efca5fb70b2e`
The spec wins on technical detail; the issue on scope.

Already on `main`:

- `ReminderNotification` entity and table, with the `(user_id, created_at, id)` index. It is
  registered in both `bank.module.ts` and `bank-routes.module.ts`.
- The sweep creates items and invalidates `/bank` when it does (`reminder-sweep-invalidation.ts`).
- Test fakes: `createInMemoryReminderNotificationRepo()`, exposed as
  `repos.reminderNotifications` by `buildBankTestApp()`.

## Implementation Steps

### Step 1 — List route
Relies on: [API → List](../../specs/in-app-notification-center-delivery-of-bill-reminders/api.md#list), [API → Authorization](../../specs/in-app-notification-center-delivery-of-bill-reminders/api.md#authorization), [Product → Item content](../../specs/in-app-notification-center-delivery-of-bill-reminders/product.md#item-content)

1. `reminders/dto/list-reminder-notifications-query.dto.ts`: `@Allow() page?: unknown`, bound
   through `@StrictQuery()` (unknown parameters answer 400; `parsePage` rejects bad and repeated
   `page`).
2. `reminders/reminder-notification.service.ts` (`ReminderNotificationService`, repository
   injected):
   - `list(userId, page)`: `findAndCount({ where: { userId }, order: { createdAt: 'DESC', id: 'DESC' }, skip, take })`,
     returning `{ notifications, pagination: buildPagination(page, 50, total) }`. Define the per-page
     constant next to the others in `pagination.ts`.
   - One private presenter, used by both routes, returns exactly `id`, `bill_name`,
     `account_name`, `nominal_date`, `amount`, `currency`, `read` (`readAt !== null`).
   - `amount`: `null` stays `null`. Otherwise the stored four-decimal string (`"99.9000"`) is
     re-expressed in the currency's exponent: strip the trailing fraction zeros (and a bare `.`),
     then `formatAmount(parseAmount(value, currency), currency)` from `currency.ts`.
     `parseAmount` alone rejects the extra decimals. Never use `Number`.
3. `reminders/reminder-notifications.controller.ts` (`ReminderNotificationsController`):
   `@OwnerScopedController('bank')` and `@UseGuards(PersonalOnlyGuard)`, so the list inherits
   `user-scoped` and organization requests get 404 before the query is validated. The owner is
   `@CurrentUser().sub` only.
4. Wiring: provider, export and re-export in `bank.module.ts`; `reminderNotifications` in
   `BankServices` and `services()` in `bank-module.loader.ts`; controller in
   `bank-routes.module.ts`; `'ReminderNotificationsController'` in `KNOWN_CONTROLLERS`.
5. The service does not read the preference or the mail config: the inbox is always readable.

Tests (`tests/bank/reminders/reminder-notifications.e2e-spec.ts`, seeded through
`repos.reminderNotifications`; set `createdAt` on the stored `rows` for ordering, since the fake
`save` stamps it):

- Empty inbox (`total_pages: 1`, `total_count: 0`); first and later pages with more than 50 items;
  past the end (empty, requested `page` kept).
- Ordering by `created_at` then `id`, read and unread together.
- Exact response keys; amounts for BRL (`99.90`), JPY (no decimals) and `null`.
- `page` of `0`, `-1`, `abc`, `1.5`, repeated, and an unknown parameter: `400 VALIDATION_FAILED`.
- Only the caller's items; organization prefix gives the uniform 404 to member, non-member and
  admin; readable with no preference row and with the in-app channel off.
- `x-cache-allow: true` and `cache-control: private, no-store`.

### Step 2 — Mark-read route
Relies on: [API → Mark read](../../specs/in-app-notification-center-delivery-of-bill-reminders/api.md#mark-read), [API → Cache](../../specs/in-app-notification-center-delivery-of-bill-reminders/api.md#cache), [Model → Read state and retention](../../specs/in-app-notification-center-delivery-of-bill-reminders/model.md#read-state-and-retention)

1. `reminders/dto/mark-reminder-notification-read.dto.ts`: `@Equals(true) read!: boolean`, plus
   an exported assertion throwing `400 VALIDATION_FAILED` when `dto.read !== true`. The explicit
   check is needed because an array body (`[]`) can pass the validation pipe with no errors.
2. `ReminderNotificationService.markRead(userId, id)`:
   - `findOneBy({ id, userId })`; if missing, `throw ownerNotFound()`.
   - If `readAt` is empty, `update({ id, userId, readAt: IsNull() }, { readAt: new Date() })`, so
     repeated or concurrent calls keep the first value. Only `read_at` is written; do not `save`
     the entity.
   - Return the presented item with `read: true`.
3. Controller: `@Patch('reminder-notifications/:id.json')`, `@MinOrgRole(OrgRole.USER)` (required
   by the role coverage spec), `@CachePolicy(CacheClass.Never)`, `@StrictBody()`. In the handler,
   assert the body first and only then `parseId(rawId)`, so an invalid body is 400 whatever the
   id. The `/bank` invalidation comes from `OwnerScopedController`.
4. `tests/support/bank/build-bank-test-app.ts`: register the real `OriginGuard` as the first
   `APP_GUARD`, as `AppModule` does, to test cross-origin refusal. Requests without `Origin` or
   `Sec-Fetch-Site` still pass, so existing specs are unaffected.

Tests (same spec file; split it if it grows unwieldy):

- Marks read and answers the list item shape; a second call keeps the first `read_at`; no other
  entity field changes.
- Missing, malformed (`abc`, `007`, `-1`) and another user's id give the same 404 body; nothing is
  written and no invalidation header is set.
- `{}`, `{ "read": false }`, `"true"`, `1`, `null`, an extra field, `[]` and no body:
  `400 VALIDATION_FAILED`, including with a malformed id.
- Organization prefix: 404, also with an invalid body.
- `Sec-Fetch-Site: cross-site` gives 403 and leaves the item unread.
- `x-skip-cache: true` and `x-cache-invalidate: /bank`.
- No `POST` or `DELETE` route exists for items (404).

## Files to Change
All paths are under `backend/`.

- `src/bank/reminders/reminder-notifications.controller.ts` (new): the two routes, with JSDoc.
- `src/bank/reminders/reminder-notification.service.ts` (new): list, mark-read, presenter.
- `src/bank/reminders/dto/list-reminder-notifications-query.dto.ts` (new)
- `src/bank/reminders/dto/mark-reminder-notification-read.dto.ts` (new)
- `src/bank/pagination.ts`: per-page constant.
- `src/bank/bank.module.ts`, `src/bank/bank-module.loader.ts`, `src/bank/bank-routes.module.ts`: wiring.
- `tests/bank/reminders/reminder-notifications.e2e-spec.ts` (new)
- `tests/support/bank/build-bank-test-app.ts`: `OriginGuard`.
- `tests/support/core/route-discovery.ts`: `KNOWN_CONTROLLERS`.

## CI Checks
Backend jobs in `.circleci/config.yml`:

- `backend_tests`: `docker-compose run --rm ward_tests yarn coverage`
- `backend_checks`: `docker-compose run --rm ward_tests yarn lint` (`yarn lint_fix` while developing)
- `backend_build`: `docker-compose run --rm ward_tests yarn build`
- `backend_typecheck`: `docker-compose run --rm ward_tests yarn typecheck`
- `backend_integration`: `yarn test:integration`. No integration spec or schema change is planned;
  it runs in CI and needs a MySQL service locally.

## Notes
- No migration, so no `migration:run` or `migration:revert` check is needed.
- No Navi warm-up entry, proxy change or new env var.
- Permanent docs (`docs/agents/backend/routes/bank.md` and others) are left to the fold issue #452.
- Logging: add none that carries item content.
