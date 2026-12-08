# Split account.service.spec.ts

`backend/src/auth/tests/account.service.spec.ts` is 381 lines (28 static + one `it.each` ×5 =
33 runtime tests). Lines 1–69 hold a local repo mock (findOneBy/save/update; `save` echoes the
entity, `update` resolves `{ affected: 1 }`) and an async `beforeEach` that hashes the
`current-password` with bcrypt, creates `user` (id 1, darthjee), mocks `authService` and
`accountEditAbuseGuardService` (`isLockedOut` false), builds a real `UserUpdateService` and the
`AccountService`. The `updateAccount` describe alone (146–380) is too large for one file, so it is
split across two files.

- `support/account-service-setup.ts` (~65 lines):
  - `export type AccountUserRepoMock` (findOneBy/save/update, same behavior as today)
  - `export interface AccountServiceSetup { service: AccountService; user: User; userRepository: AccountUserRepoMock; authService: { assertAvailableForUpdate: jest.Mock }; accountEditAbuseGuardService: { isLockedOut: jest.Mock; registerFailure: jest.Mock; reset: jest.Mock } }`
  - `export async function setupAccountService(): Promise<AccountServiceSetup>`
- `account.service.spec.ts` keeps `getAccount` and `updateAccount with a locale` (~100 lines, 14 runtime tests).
- `account.service.update.spec.ts`: the success and edge sub-describes of `updateAccount`
  (only username, only email, only newPassword, all three, no fields, self-exclusion, deny race,
  session gone; ~160 lines, 11 tests).
- `account.service.update-rejections.spec.ts`: wrong current password, username taken, email
  taken, locked out (~120 lines, 8 tests).

Wrap both new files in `describe('AccountService') > describe('updateAccount')` so the test
names stay identical.

## Files to Change
- `backend/src/auth/tests/support/account-service-setup.ts` — new; shared setup
- `backend/src/auth/tests/account.service.spec.ts` — keep getAccount + locale blocks
- `backend/src/auth/tests/account.service.update.spec.ts` — new; success/edge updateAccount cases
- `backend/src/auth/tests/account.service.update-rejections.spec.ts` — new; rejection cases
