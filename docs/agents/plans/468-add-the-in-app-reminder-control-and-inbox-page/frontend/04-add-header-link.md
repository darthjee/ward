# Add the Reminders header link

In `HeaderHelper`'s `renderAccountLinks`, add a "Reminders" `Nav.Link` to `#/bank/reminder-notifications` before the "My account" dropdown. The existing gate already hides it while logged out or pending approval, and it shows in every context. It has no counter, and the header fetches nothing from the inbox.

Specs: shown when logged in (before "My account"), hidden when logged out and when pending approval.

Relies on: [frontend.md: Navigation](../../../specs/in-app-notification-center-delivery-of-bill-reminders/frontend.md#navigation)

## Files to Change
- `frontend/assets/js/components/common/header/helpers/HeaderHelper.jsx` — the link.
- `frontend/specs/assets/js/components/common/header/helpers/HeaderHelperSpec.js` — visibility cases.
