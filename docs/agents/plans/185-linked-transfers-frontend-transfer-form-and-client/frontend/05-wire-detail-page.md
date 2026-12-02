# Wire into the detail page (canWrite + AccountDetailHelper)

**`useAccountDetail`**: add `canWrite = useCan(ACTIONS.WRITE)` next to `canManageAccounts` / `canDelete`, expose it on `state`, and update the JSDoc `@returns`. This is UX only: the backend 403 stays the enforcement.

**`AccountDetailHelper.jsx`**: in `renderLoaded`, right after `renderSlot(options.renderShortcuts, …)` and before `renderForm(...)`, render `<TransferForm context={state.context} account={account} reload={handlers.onRetryLoad} />`.

Verified wiring: `AccountDetailHelper` receives no `reload` prop or option. The page's account + ledger reload reaches it only as the page handler `handlers.onRetryLoad`, built in `common/detail/controllers/detailHandlers.js` as `onRetryLoad: () => reload()` (where `reload` is `useAccountLedger`'s `setAttempt` bump). It is already used by the helper twice: the load-error alert (`onRetry={handlers.onRetryLoad}`) and `StatementsHistory`, whose `onUndone` callback runs the local `onHistoryUndone(handlers)`, which calls `handlers.reconcile.onReset()` and then `handlers.onRetryLoad()`. The Transfer form does not touch reconcile mode, so it takes `handlers.onRetryLoad` directly, with no wrapper. `useAccountLedger` keeps the previous `data` while reloading, so the page does not flash a loading state.

It is rendered only when all of these hold:

- `!account.archived_at`;
- `account.type !== 'provider_expense'`;
- `state.canWrite`.

Put this guard in a tiny exported pure function (`canTransfer(account, state)`) in the transfers folder, so the helper gains about 3 lines and stays under max-lines 300. If it does not, move the slot into a small `renderTransfer` helper module.

Specs:

- `useAccountDetailSpec.js`: `canWrite` is true for owner / admin / user roles, and false for a `null` or unknown role.
- `AccountDetailHelperSpec.js`, plus `canTransfer` in its own small spec:
  - the Transfer button renders on regular, debt and investment accounts;
  - it comes after the type's shortcut slot when present, and is alone on regular accounts;
  - it is hidden on archived accounts, `provider_expense` accounts, and when `canWrite` is false;
  - the ledger inline form still renders alongside it, independent of it.
  - Adjust the existing "renders the shortcuts slot between the Ledger heading and the inline form" ordering test to include the Transfer row.
- Per-type detail helper specs. All four exist and all render through `AccountDetailHelper.render` (verified: each helper imports `common/detail/helpers/AccountDetailHelper.jsx` and returns `AccountDetailHelper.render(state, handlers, {...})`). Their state fixtures do not set `canWrite` today, so add `canWrite: true` to each fixture's defaults:
  - `frontend/specs/assets/js/components/resources/bank/accounts/pages/helpers/BankAccountDetailHelperSpec.js` — the Transfer button renders, after the Ledger heading and before the inline form (no type shortcuts on regular accounts).
  - `frontend/specs/assets/js/components/resources/bank/debts/pages/helpers/BankDebtDetailHelperSpec.js` — the Transfer button renders after the debt's own shortcuts (`containsInOrder`), and is hidden in the existing "archived debt" case.
  - `frontend/specs/assets/js/components/resources/bank/investments/pages/helpers/BankInvestmentDetailHelperSpec.js` — the Transfer button renders after the investment's own shortcuts (Update value etc.).
  - `frontend/specs/assets/js/components/resources/bank/providers/pages/helpers/BankProviderDetailHelperSpec.js` — its fixture is `type: 'provider_expense'`: assert the Transfer button is **not** rendered even with `canWrite: true`.
- The page-level specs (`BankAccountDetailSpec.js`, `BankDebtDetailSpec.js`, `BankInvestmentDetailSpec.js`, `BankProviderDetailSpec.js`) mount the whole page with stubbed clients. They need no new assertion, but run them: the Transfer row renders closed and makes no request until opened, so they should pass unchanged. If any of them counts `listAccounts` calls, it must still see none from the closed form.

## Files to Change
- `frontend/assets/js/components/resources/bank/common/detail/hooks/useAccountDetail.js` — add `canWrite`.
- `frontend/assets/js/components/resources/bank/common/detail/helpers/AccountDetailHelper.jsx` — render the gated `TransferForm` after the shortcuts slot.
- `frontend/assets/js/components/resources/bank/common/transfers/canTransfer.js` — new pure gate.
- `frontend/specs/assets/js/components/resources/bank/common/detail/hooks/useAccountDetailSpec.js` — add the `canWrite` cases.
- `frontend/specs/assets/js/components/resources/bank/common/detail/helpers/AccountDetailHelperSpec.js` — add the Transfer row cases and adjust the ordering test.
- `frontend/specs/assets/js/components/resources/bank/common/transfers/canTransferSpec.js` — new spec.
- `frontend/specs/assets/js/components/resources/bank/accounts/pages/helpers/BankAccountDetailHelperSpec.js` — `canWrite: true` fixture default, Transfer row alone after the Ledger heading.
- `frontend/specs/assets/js/components/resources/bank/debts/pages/helpers/BankDebtDetailHelperSpec.js` — `canWrite: true` fixture default, Transfer after the debt shortcuts, hidden when archived.
- `frontend/specs/assets/js/components/resources/bank/investments/pages/helpers/BankInvestmentDetailHelperSpec.js` — `canWrite: true` fixture default, Transfer after the investment shortcuts.
- `frontend/specs/assets/js/components/resources/bank/providers/pages/helpers/BankProviderDetailHelperSpec.js` — `canWrite: true` fixture default, no Transfer on `provider_expense`.
