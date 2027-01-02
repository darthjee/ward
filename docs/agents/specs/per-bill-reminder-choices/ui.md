# Bank UI

No new page, route or navigation entry. One shared **Email reminder** section is added to two
existing pages, **Personal context only**: in an organization context it is not rendered and no
request is made.

## Placement

| Bill | Page |
| --- | --- |
| Recurring and one-off provider bills | Edit bill (`<ui>/bank/bills/:billId/edit`), not the new-bill page |
| Debt | Debt detail (`<ui>/bank/debts/:accountId`), hidden on an archived debt |

Bills of archived providers have no edit page, so they have no control. Credit cards get none. The
section sits outside the bill form and never submits it.

## Controls

- A checkbox for sending email reminders for this bill.
- A lead-time choice between **Default**, showing the owner's current number of days, and
  **Custom**, with a number input accepting integers from `1` to `90`.
- The lead-time controls are disabled while the checkbox is off; the stored window is kept.
- Its own **Save** button, enabled only when the values differ from the server's, sending only the
  changed fields. Choosing Default sends `lead_days: null`.
- A **Use default settings** action sending `{ "enabled": true, "lead_days": null }`.

## Behaviour

- The section reads the bill's setting and the owner-wide preference. The server is the only
  source of values.
- While the owner-wide preference is off, the section says reminders are off and links to My
  Account. The controls stay usable, and the choice applies once reminders are on.
- It has its own loading, error and success states, like the My Account reminder section: controls
  disabled while loading or saving, a failed save keeps the draft, a failed load leaves the
  controls disabled, no polling or retry.
- No recipient address, delivery status or promise that an email is sent.
- The My Account section does not change.

## Reference

- [Providers and bills UI](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/ui/providers-and-bills.md)
- [My Account: bill reminders](https://github.com/darthjee/ward/blob/main/docs/agents/modules/auth.md#my-account-bill-reminders)
- [Reminders client](https://github.com/darthjee/ward/blob/main/frontend/assets/js/client/bank/RemindersClient.js)

## Required tests

- Inherited state, opt-out, reset and custom-day editing, including invalid values.
- The reminders-off notice when the owner-wide preference is disabled.
- Only changed fields are sent, and saving does not submit the bill form.
- Not rendered, and no request, in an organization context or on an archived debt.
