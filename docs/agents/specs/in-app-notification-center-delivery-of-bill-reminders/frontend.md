# Frontend

Personal context only. Nothing here calls an `/orgs/:orgId` route.

## Preference control

The existing **Bill Reminders** section on My Account covers both channels:

- two separate checkboxes, **Email** and **In-app**, and the one lead-time select, which applies to
  both;
- copy that no longer describes reminders as email only, and still promises no delivery;
- the existing single Save, enabled when any of the three values differs from the server's, and the
  existing loading, error and success states. Nothing is defaulted or stored in the browser.

## Inbox page

- Route `#/bank/reminder-notifications`, with `?page=`, a personal route with no organization form.
- Each item shows the bill label, account label, nominal due date, amount with currency or "not
  set", whether it is unread, and a link to the Bank calendar (`#/bank/calendar`, as the email).
- Unread items are visually and textually distinct and have a "Mark as read" action. Opening the
  page or following the link does not mark anything.
- States: loading, error, empty, list. The empty state points to the My Account preference. A failed
  "Mark as read" leaves the item unread and shows an error. After success the list is reloaded.
- Pagination follows the other Bank lists. There is no polling.

## Navigation

A "Reminders" link in the header, for logged-in approved users, whatever the context, leading to
the personal inbox. It has no counter, so no page load fetches the inbox and Bank stays lazy.

## Reference

- [My Account: Bill Reminders](https://github.com/darthjee/ward/blob/main/docs/agents/modules/auth.md#my-account-bill-reminders)
- [Bank UI](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/ui.md)

## Required tests

- Each checkbox saves independently; the lead time is shared; load and save failures.
- Inbox loading, error, empty, unread and read states, pagination, and a missing amount.
- Mark as read, success and failure.
- The calendar link, and no organization request from any context.
