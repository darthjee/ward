# Card create and edit pages

`<ui>/bank/credit-cards/new` and `/:accountId/edit`, built like the debt and investment forms.

- `creditCardFormFields.js`: empty and from-account builders (read `paying_account.id`),
  validation and `changedNestedFields(..., 'credit_card')`. Reuse `scheduleFields.js` and
  `integerIn`. `closing_day` / `due_day`: 1-31, both or neither, error on the missing one, typed
  values kept, no request. Both blank sends `null` for both. No client-side clamping.
- Opening balance: no input (`omitOpeningBalance`), the form value stays zero; create sends
  `"0"`, edit never changes it. Opening date defaults to today.
- Labels: "Bank" is **Issuer**; `account_number` is **Card reference (optional)** with a hint not
  to type the full number; no branch field, no CVV.
- Fields: Closing day, Due day, then `ScheduleFieldsHelper` (Bills from, Show in Calendar,
  Default paying account). Help text: days 29-31 use the month's last day when shorter; clearing
  both days disables statements; statements need Bills from; nothing is paid automatically.
- A currency change clears a mismatched paying account on **both** pages. `useScheduleForm` only
  does this with `create: true`; add a neutral option rather than passing `create` on edit.
- A stored paying account no longer offered (archived, deleted) shows as empty and is not sent
  unless changed.
- Archived card: name-only form (shared behaviour). Errors: shared `AccountFormController`
  (name clash on the field, 400 / 422 / 409 in the alert with values kept, 5xx with Retry).
- Routes `.../new` and `.../:accountId/edit` (`new` before the `:accountId` routes) and page keys
  `bank-credit-card-new`, `bank-credit-card-edit`. Role gate and wrong-type redirect come from
  the shared page hooks.

## Files to Change

All under `frontend/assets/js/components/resources/bank/credit_cards/` (new):

- `pages/BankCreditCardNew.jsx`, `pages/BankCreditCardEdit.jsx`
- `pages/controllers/creditCardFormFields.js`, `BankCreditCardFormController.js`,
  `BankCreditCardNewController.js`, `BankCreditCardEditController.js`
- `pages/helpers/BankCreditCardFormHelper.jsx`

Elsewhere:

- `frontend/assets/js/components/resources/bank/common/form/hooks/useScheduleForm.js`
- `frontend/assets/js/components/resources/bank/common/form/controllers/scheduleFields.js` (JSDoc)
- `frontend/assets/js/utils/routing/routes.js`
- `frontend/assets/js/components/helpers/AppHelper.jsx`
- Specs mirroring every new file (pairing, ranges, blank pair, `bills_from` autofill, zero
  opening balance, payload keys, changed-only PATCH, keep-values on error, archived, role,
  wrong type); update `useScheduleFormSpec.js` if present (else add), `HashRouteResolverSpec.js`,
  `AppHelperSpec.js`
