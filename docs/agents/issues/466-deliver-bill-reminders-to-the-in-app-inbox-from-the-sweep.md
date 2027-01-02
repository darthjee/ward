**Spec hub:** [docs/agents/specs/in-app-notification-center-delivery-of-bill-reminders/specs.md](docs/agents/specs/in-app-notification-center-delivery-of-bill-reminders/specs.md)

# Deliver bill reminders to the in-app inbox from the sweep

## Context

The existing reminder sweep sends email only. With the in-app preference and notification table in place, the same sweep must also create inbox items, each channel independent of the other. Backend Bank module only; Auth and Mail code stay unchanged.

This issue implements part of the spec for #451. The spec hub is the path in this issue's `**Spec hub:**` pointer. The hub is the technical source of truth: where it and this issue disagree on technical detail, the hub wins.

**Implements:** [delivery.md](docs/agents/specs/in-app-notification-center-delivery-of-bill-reminders/delivery.md), [product.md](docs/agents/specs/in-app-notification-center-delivery-of-bill-reminders/product.md), [specs.md → Changed statements elsewhere](docs/agents/specs/in-app-notification-center-delivery-of-bill-reminders/specs.md#changed-statements-elsewhere), [api.md → Cache](docs/agents/specs/in-app-notification-center-delivery-of-bill-reminders/api.md#cache)

## What to do

- Select owners that have a channel to serve, load the eligible occurrences once, and run the in-app pass before the email pass.
- Deliver each item as one short transaction under the preference lock, storing the content snapshot from `product.md`.
- Add per-occurrence failure isolation, the separate in-app cap of 500, the owner-marking rules, `has_more`, and the `in_app_created` and `in_app_failed` response counts.
- Invalidate `/bank` from the sweep only when it created at least one item.
- Update every place that says a disabled email makes the sweep read and write nothing, or that the sweep invalidates no cache: `docs/agents/modules/bank/bills.md`, `docs/agents/deployment.md`, `docs/agents/backend/routes/bank.md` and any other you find. Reconcile the in-process worker spec or the permanent docs in the same PR, as the hub section says.
- Add no new trigger, worker, setting or dependency, and raise no existing limit.
- Carry the `**Implements:**` links above to the hub sections this issue implements.

## Acceptance criteria

- A channel that is disabled, unavailable or failing never changes the other, and email behaviour (preference, content, retries, delivery rows, history) is unchanged.
- With email disabled, in-app users are served and no delivery row is read or written.
- Sequential and concurrent sweeps create one item per occurrence identity.
- Logs hold only user ids, notification ids and fixed codes.
- Tests cover every item in the Required tests of `delivery.md` and `product.md`, including MySQL integration coverage for the concurrent case, and sweep invalidation only when an item was created.

## Dependencies

Blocked by "Add the in-app reminder preference and notification storage".

## Autonomous decisions

- **Scope boundaries:** the sweep, its response counts, its cache invalidation and the statements they change; the inbox routes (#467), the frontend (#468), proxy, Navi, Auth and Mail code stay out (stated by the issue and the spec hub).
- **Alternative solutions:** as decided by the spec hub (the existing sweep serves both channels, and inserting the row is the delivery, with no status or retry counter); not reopened.
- **Edge cases:** those of `product.md` and of Preference races and Limits in `delivery.md`; no new ones added.
- **Channel caps:** a channel that reached its cap is treated like today's cut-off, checked before each occurrence, and leaves unmarked any owner it still had to serve, while the other channel goes on (stated by `delivery.md`; the check point follows the current sweep).
- **Backward compatibility:** email behaviour and stored rows are unchanged, the two response counts are additive and there is no new migration; existing specs that assert the exact response shape, the mail-disabled no-op or the lack of invalidation are updated (stated by the spec).
- **Sweep invalidation:** declared with the existing `InvalidatesPathsAfter`, resolving to `/bank` when `in_app_created` is above 0 and to nothing otherwise, with no extra field in the response (existing convention, as in the scheduled-transfer sweep).
- **Failure log code:** an in-app failure logs the user id and a fixed code of its own, such as `in_app_delivery_failed`, never the error message; there is no notification id to log when the insert failed (existing convention).
- **Testing strategy:** the `Required tests` of `delivery.md` and `product.md` plus the sweep invalidation test of `api.md`, extending `backend/tests/bank/reminders/`, with the concurrent case in the MySQL integration suite (existing convention).
- **Performance and security:** no new route, secret or authorization rule and no raised limit; `security` and `data-access` review the change, since it adds response counts and writes personal data (project convention).
- **Owning module:** the existing lazy Bank module; the sweep module also registers the notification entity, with no access to other modules' data (stated by the spec hub).
- **Data sensitivity and ownership:** each item is owned by the preference's `user_id` and holds only the snapshot listed in `product.md`; logs and the response carry no content (stated by the spec).
- **Memory footprint:** no new module, worker or dependency, and occurrences are still loaded once per owner (stated by the spec).
- **Caching:** the sweep route stays `never`, there is no Navi warm-up entry, and the stale list after an in-process or lost-response sweep is the gap accepted in `api.md`.
- **Documentation extent:** correct only the statements this change makes false, including the response shape in `routes/bank.md`, the selection steps in `bills.md`, the "Mail disabled" row in `mail.md` and the `InvalidatesPathsAfter` users in `architecture/caching.md`; folding the rest of the spec stays with #452 (assumption: smallest scope).
- **In-process worker spec:** the worker (#461) is not on `main`, so update its spec where it says a disabled email reads and writes nothing or that the sweep invalidates no cache; if the worker has merged by implementation time, update the permanent docs it added too (stated by the spec hub).
- **Scheduler path in deployment docs:** while editing "Bill reminder scheduler" in `docs/agents/deployment.md`, drop the claim that the proxy adds an external `/api` prefix and say to call `/bank/reminders/sweep.json` through the proxy, which invalidation needs (`api.md`; no proxy rule or backend global prefix provides `/api`).
- **Snapshot source:** reuse the occurrences `eligibleOccurrences` already returns, with `billName` stored as `bill_name`, `providerName` as `account_name`, and `amount` and `currency` as given; no further source lookup (existing code already matches the labels in `product.md`).
- **Dependency:** the storage this issue waits on is on `main` (#465, PR #470), so nothing blocks it and no migration is added here.

## Follow-ups

- The #461 plan should be checked against the two-channel sweep before it is implemented.
