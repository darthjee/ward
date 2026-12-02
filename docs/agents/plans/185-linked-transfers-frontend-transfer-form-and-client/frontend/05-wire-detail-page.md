# Wire into the detail page (canWrite + AccountDetailHelper)

**`useAccountDetail`**: add `canWrite = useCan(ACTIONS.WRITE)` next to `canManageAccounts` / `canDelete`, expose it on `state`, and update the JSDoc `@returns`. This is UX only: the backend 403 stays the enforcement.

**`AccountDetailHelper.jsx`**: in `renderLoaded`, right after `renderSlot(options.renderShortcuts, …)` and before `renderForm(...)`, render `<TransferForm context={state.context} account={account} reload={handlers.reload ?? options.reload} />`. Thread the page's `reload` the same way `StatementsHistory` receives its `onUndone` / reload callback, so that the account and ledger reload after a transfer. It is rendered only when all of these hold:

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
- Check the per-type `*DetailHelperSpec` files: the debt and investment detail pages should now show the Transfer button after their own shortcuts. Add one assertion each if they render through the shared helper with a `canWrite` state.

## Files to Change
- `frontend/assets/js/components/resources/bank/common/detail/hooks/useAccountDetail.js` — add `canWrite`.
- `frontend/assets/js/components/resources/bank/common/detail/helpers/AccountDetailHelper.jsx` — render the gated `TransferForm` after the shortcuts slot.
- `frontend/assets/js/components/resources/bank/common/transfers/canTransfer.js` — new pure gate.
- `frontend/specs/assets/js/components/resources/bank/common/detail/hooks/useAccountDetailSpec.js` — add the `canWrite` cases.
- `frontend/specs/assets/js/components/resources/bank/common/detail/helpers/AccountDetailHelperSpec.js` — add the Transfer row cases and adjust the ordering test.
- `frontend/specs/assets/js/components/resources/bank/common/transfers/canTransferSpec.js` — new spec.
- Per-type detail helper specs (debts, investments, accounts) — one assertion each where applicable.
