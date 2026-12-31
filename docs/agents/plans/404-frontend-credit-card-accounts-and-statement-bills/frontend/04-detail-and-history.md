# Card detail, cycle info and bill history

`<ui>/bank/credit-cards/:accountId` through `useAccountDetail(CREDIT_CARDS_BASE)` and
`AccountDetailHelper`.

- Header block (`CreditCardInfoHelper`, using `DetailEntry` and `ScheduleInfoHelper`): issuer,
  card reference, currency, opening date, notes; then closing day, due day, Bills from, Show in
  Calendar, default paying account, plus a short note (negative balance is owed; month-end
  clamping; no statements without both days). The note is its own helper function.
- `BillHistory` after the ledger with `sourceType="credit_card"` (account route, pagination,
  off-schedule badge, Undo hidden when archived or for a `user`; no charge warning).
- No shortcuts, no sign change, no card-specific ledger column.
- Transfers: `canTransfer` returns `false` for `credit_card`; the ledger also hides **Link as
  transfer** on card rows (pass a flag from `AccountDetailHelper` into the table state). Unlink
  stays as is (bill payment pairs never offer it).
- Route `/bank/credit-cards/:accountId` and page key `bank-credit-card`.

## Files to Change

- `frontend/assets/js/components/resources/bank/credit_cards/pages/BankCreditCardDetail.jsx` (new)
- `frontend/assets/js/components/resources/bank/credit_cards/pages/helpers/BankCreditCardDetailHelper.jsx` (new)
- `frontend/assets/js/components/resources/bank/credit_cards/pages/helpers/CreditCardInfoHelper.jsx` (new)
- `frontend/assets/js/components/resources/bank/common/transfers/canTransfer.js`
- `frontend/assets/js/components/resources/bank/common/transfers/helpers/TransferRowActionsHelper.jsx`
- `frontend/assets/js/components/resources/bank/common/detail/helpers/AccountDetailHelper.jsx`
  (240 lines today; keep under 300)
- `frontend/assets/js/components/resources/bank/common/detail/helpers/LedgerTableHelper.jsx` (JSDoc)
- `frontend/assets/js/components/resources/bank/common/bills/BillHistory.jsx` and
  `UndoPaymentConfirm.jsx` (JSDoc)
- `frontend/assets/js/utils/routing/routes.js`
- `frontend/assets/js/components/helpers/AppHelper.jsx`
- Specs mirroring the new files (cycle fields, unset values, balance, archived banner, role
  gating, Not-found, wrong-type redirect both ways, history paid / skipped / undo / empty /
  pagination); update `canTransferSpec.js`, `TransferRowActionsHelperSpec.js` (or add),
  `HashRouteResolverSpec.js`, `AppHelperSpec.js`
