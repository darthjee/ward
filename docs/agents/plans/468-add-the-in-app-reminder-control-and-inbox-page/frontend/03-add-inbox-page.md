# Add the inbox route and page

**Route.** Add `['/bank/reminder-notifications', 'bank-reminder-notifications']` to `ROUTES_PERSONAL` (before `'/'`) and map the key in `AppHelper`'s `PAGES`. Add no `ROUTES_CONTEXT` or `SECTIONS_CONTEXT` row: a context switch then lands on the new context's landing page, an `/orgs/<id>` form falls back like any unknown hash, and the remembered context is unchanged.

**Page**, under `components/resources/bank/reminder_notifications/`, following the scheduled transfers list (page, hook, helper):

- `pages/BankReminderNotificationList.jsx`: thin page; renders `NotFound` on a load `404`.
- `pages/hooks/useReminderNotifications.js`: reads `pageFromHash(currentHash())`, loads with `runLoad` / `buildLoadEffect` using the `PERSONAL` constant (not the route context), keeps an `attempt` counter for Retry and reload, and holds the mark state.
- `pages/controllers/ReminderNotificationsController.js`: the mark-read logic.
  - Pending state is per item id, so other unread items stay usable; a repeated call for a pending id does nothing.
  - Success reloads the current page. A failure leaves the item unread and sets an error.
  - A session-expired rejection (or an `undefined` result) shows nothing and does not reload.
  - `BankErrorAlert` renders nothing for a `notFound` error, so a `404` from mark-read must be turned into a visible error (keep its message, change the kind) rather than passed through.
  - Clear the mark error on a new attempt and on a page change.
- `pages/helpers/BankReminderNotificationListHelper.jsx`: heading "Reminders", load error alert (Retry and dismiss), mark error alert (dismiss), then loading, error, empty or list, and `BankPagination` with `hrefFor` building `#/bank/reminder-notifications?page=N`. The empty state reuses `EmptyAccountList` with a link to `#/account/my-account`. Pagination stays when the returned list is empty but there is more than one page.
- `common/ReminderNotificationItem.jsx`: its own component. Shows `bill_name`, `account_name`, `formatDate(nominal_date)`, `formatMoney(amount, currency)` or "not set" when `amount` is `null`, and a plain `#/bank/calendar` link. Unread items get both a visual style (for example a highlight and bold label) and an "Unread" text badge, plus the "Mark as read" button, disabled while pending. Neither opening the page nor following the link marks anything.

Text is rendered through React's default escaping. Nothing is polled or stored.

Specs: route resolution (including the query string and the `/orgs/<id>` form), the `AppHelper` mapping, loading, error, empty, unread and read states, pagination and an invalid `?page=`, missing amount, mark success and failure (including `404` and session expiry), the calendar link, no mark on load, and no organization request from any context.

Relies on: [frontend.md: Inbox page](../../../specs/in-app-notification-center-delivery-of-bill-reminders/frontend.md#inbox-page), [product.md: Item content](../../../specs/in-app-notification-center-delivery-of-bill-reminders/product.md#item-content), [product.md: Edge cases](../../../specs/in-app-notification-center-delivery-of-bill-reminders/product.md#edge-cases), [api.md: List](../../../specs/in-app-notification-center-delivery-of-bill-reminders/api.md#list), [api.md: Mark read](../../../specs/in-app-notification-center-delivery-of-bill-reminders/api.md#mark-read), [api.md: Cache](../../../specs/in-app-notification-center-delivery-of-bill-reminders/api.md#cache)

## Files to Change
- `frontend/assets/js/utils/routing/routes.js` — personal route.
- `frontend/assets/js/components/helpers/AppHelper.jsx` — page mapping.
- `frontend/assets/js/components/resources/bank/reminder_notifications/pages/BankReminderNotificationList.jsx` — new.
- `frontend/assets/js/components/resources/bank/reminder_notifications/pages/hooks/useReminderNotifications.js` — new.
- `frontend/assets/js/components/resources/bank/reminder_notifications/pages/controllers/ReminderNotificationsController.js` — new.
- `frontend/assets/js/components/resources/bank/reminder_notifications/pages/helpers/BankReminderNotificationListHelper.jsx` — new.
- `frontend/assets/js/components/resources/bank/reminder_notifications/common/ReminderNotificationItem.jsx` — new.
- `frontend/specs/assets/js/components/resources/bank/reminder_notifications/` — mirroring specs for the five new files.
- `frontend/specs/assets/js/utils/routing/HashRouteResolverSpec.js` — new route cases.
- `frontend/specs/assets/js/utils/routing/sectionTargetSpec.js` — a switch from the inbox lands on the landing page.
- `frontend/specs/assets/js/components/helpers/AppHelperSpec.js` — page mapping.
