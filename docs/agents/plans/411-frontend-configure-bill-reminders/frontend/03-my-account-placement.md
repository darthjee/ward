# My Account placement

`MyAccount` returns a fragment: the existing `MyAccountHelper.render(state, handlers)` followed by
`<BillReminderSettings />` in its own `container` (the section may own that wrapper). Do not touch
`MyAccountController`, `MyAccountHelper`, `AccountEditFormHelper` or `AccountsClient`, so the
profile state, payload and baseline stay unchanged. Update the `MyAccount` JSDoc.

No organization guard is needed: My Account is a personal-only route and nothing else renders the
section.

Specs: add a case that `MyAccount` renders the Bill Reminders section beside the profile form; the
existing My Account specs must pass unchanged.

## Files to Change

- `frontend/assets/js/components/resources/accounts/pages/MyAccount.jsx`
- `frontend/specs/assets/js/components/resources/accounts/pages/MyAccountSpec.js`
