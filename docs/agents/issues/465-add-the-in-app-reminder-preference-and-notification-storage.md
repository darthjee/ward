**Spec hub:** [docs/agents/specs/in-app-notification-center-delivery-of-bill-reminders/specs.md](docs/agents/specs/in-app-notification-center-delivery-of-bill-reminders/specs.md)

# Add the in-app reminder preference and notification storage

## Context

Ward is adding an optional, personal in-app inbox for Bank bill reminders beside the existing email. This issue adds the storage the feature needs and the opt-in preference in the backend Bank module.

This issue implements part of the spec for #451. The spec hub is the path in this issue's `**Spec hub:**` pointer. The hub is the technical source of truth: where it and this issue disagree on technical detail, the hub wins.

**Implements:** [model.md](docs/agents/specs/in-app-notification-center-delivery-of-bill-reminders/model.md), [api.md → Preference](docs/agents/specs/in-app-notification-center-delivery-of-bill-reminders/api.md#preference)

## What to do

- Add `in_app_enabled` (boolean, not null, default `false`) to `bank_reminder_preferences`, with the index the sweep needs to select in-app preferences by cursor.
- Create the `bank_reminder_notifications` table, its entity, the unique occurrence identity and the list index.
- Make the migration additive only: it creates no rows, opts nobody in and does not touch `bank_reminder_deliveries`.
- Accept and return `in_app_enabled` on GET and PATCH `<base>/reminders.json`. Any preference write keeps resetting `last_swept_at`.
- Out of scope: sweep delivery, the inbox routes and the frontend.
- Carry the `**Implements:**` links above to the hub sections this issue implements.

## Acceptance criteria

- A missing preference row reads as `enabled: false`, `in_app_enabled: false`, `lead_days: 3`, and reading creates nothing.
- Each channel flag changes alone. PATCH needs at least one of `enabled`, `in_app_enabled`, `lead_days`, rejects `null`, empty and unknown bodies, and existing requests keep working.
- Organization contexts get the uniform `404`, and cache classes stay `user-scoped` (GET) and `never` (PATCH).
- Tests cover: existing preferences and deliveries unchanged by the migration, with `in_app_enabled` false; the database rejecting a second row with the same identity, including for a debt; the preference rules above.

## Dependencies

None.

## Autonomous decisions

- **Scope boundaries:** as stated in "What to do": storage and the preference only; sweep delivery, inbox routes and frontend stay out (stated by the issue).
- **Alternative solutions:** extend `bank_reminder_preferences` rather than add a separate preference store, and add a notifications table with no delivery status (stated by the spec, `model.md`).
- **Edge cases:** the sweep is not changed here, so opting in to in-app delivers nothing until the delivery work lands, and an in-app-only preference is not selected by the current sweep (the sweep is out of scope).
- **Backward compatibility:** the migration is additive, existing PATCH bodies keep working and the response only gains `in_app_enabled`; existing specs asserting the exact preference shape are updated (stated by the issue and `api.md`).
- **Migration:** a new migration after the latest one, whose `down` removes only what its `up` added, following the existing Bank migrations (existing convention).
- **Testing strategy:** Jest specs for the preference service and routes, plus MySQL integration coverage for the migration and the unique identity, following the existing reminder tests (existing convention).
- **Performance and security:** no new route and no new authorization logic; the existing JWT owner, personal-only guard and CSRF guard still apply, and the new indexes are the only ones the spec asks for (`model.md`).
- **Owning module:** the existing lazy Bank module, with no access to other modules' data and no physical foreign key (stated by the spec hub).
- **Data sensitivity and ownership:** notification rows hold a snapshot of personal financial data owned by `user_id`; this issue adds no route that reads or writes them (`product.md`, `api.md`).
- **Memory footprint:** no new module, worker, timer or dependency, so no material change (stated by the spec hub).
- **Caching:** GET stays `user-scoped`, PATCH stays `never` with the existing `/bank` invalidation, and there is no Navi warm-up entry (stated by the issue and `api.md`).
- **Permanent documentation:** left to the fold step in the spec hub's fold map, not moved by this issue (assumption: smallest scope).
- **Entity registration:** the notification entity is registered wherever the other reminder entities are (`BankRoutesModule`, `BankModule` and the test data sources), with no service or route using it yet (existing convention).
- **Notification columns:** exactly the ones in the `model.md` table, so there is no `updated_at`; snapshot columns take the type and size of their source columns (stated by the spec, `model.md`).
- **Preference sweep index:** on `(in_app_enabled, last_swept_at, id)`, mirroring the existing email index on `enabled` (stated by the spec, `model.md`).
