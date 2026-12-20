# Update documentation and the convention note

Update the Bank docs to the new paths and remove the transition note:
- `docs/agents/modules/bank.md`: rewrite the "Root", "`support/`" and "Integration specs" rules (around lines 168 to 182) for `tests/support/bank/`, including the `account.test-support.ts` and `bank-controllers.test-support.ts` names. Keep the table row in the "Tests" section consistent with the new layout.
- `docs/agents/architecture/modular-pattern.md`: change the path of `build-bank-test-app.ts` (line 60) to `backend/tests/support/bank/build-bank-test-app.ts`.
- `docs/agents/contributing.md`: remove the sentence "Bank is still being moved (Epic #363): until then its support files stay in `tests/bank/`" (around line 139) and the trailing "Bank is still being moved" wording, so the convention reads as complete.

Do not edit `docs/agents/issues/` or `docs/agents/plans/`.

## Files to Change
- `docs/agents/modules/bank.md` — update the Tests layout rules and the support paths
- `docs/agents/architecture/modular-pattern.md` — update the `build-bank-test-app.ts` path
- `docs/agents/contributing.md` — remove the transition note about Bank support files
