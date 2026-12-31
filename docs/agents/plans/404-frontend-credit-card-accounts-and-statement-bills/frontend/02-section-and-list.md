# Card section, list page and routing

Register the section and add the list page at `<ui>/bank/credit-cards`.

- `sections.js`: `CREDIT_CARDS_BASE = '/bank/credit-cards'` and
  `['credit_card', CREDIT_CARDS_BASE]` in `SECTION_BY_TYPE`. This alone drives the wrong-type
  redirect, transfer-marker links and Calendar links.
- `routes.js`: the list route in `ROUTES_CONTEXT` and a `SECTIONS_CONTEXT` row, so a context
  switch from any card page lands on the card list. The other routes come with their pages
  (steps 3 and 4).
- `BankMenuHelper`: a **Credit cards** entry after Debts.
- `AppHelper`: page key `bank-credit-cards`.
- List page using `useAccountList('credit_card')`. Columns: name, issuer, card reference (masked,
  blank when `null`), currency, current balance. Shared archived toggle, empty state, **New
  card** gated by role, no grand total.

## Files to Change

- `frontend/assets/js/components/resources/bank/common/sections.js`
- `frontend/assets/js/components/resources/bank/common/detail/accountTypeGuard.js` (JSDoc)
- `frontend/assets/js/components/resources/bank/common/list/hooks/useAccountList.js` (JSDoc)
- `frontend/assets/js/utils/routing/routes.js`
- `frontend/assets/js/components/common/header/bankMenu/helpers/BankMenuHelper.jsx`
- `frontend/assets/js/components/helpers/AppHelper.jsx`
- `frontend/assets/js/components/resources/bank/credit_cards/pages/BankCreditCardList.jsx` (new)
- `frontend/assets/js/components/resources/bank/credit_cards/pages/helpers/BankCreditCardListHelper.jsx` (new)
- Specs: mirrors of the two new files (active / archived rows, order as returned, empty state,
  Not-found, 5xx retry, role gating, escaping); update `sectionsSpec.js`,
  `accountTypeGuardSpec.js`, `HashRouteResolverSpec.js`, `sectionTargetSpec.js`,
  `BankMenuSpec.js`, `BankMenuHelperSpec.js`, `AppHelperSpec.js`
