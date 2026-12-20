# Move the specs and fix their imports

`git mv` the six specs (paths relative to `frontend/specs/assets/js/client/`):

| From | To |
|---|---|
| `ApiClientSpec.js` | `api/ApiClient/ApiClientSpec.js` |
| `ApiClientErrorExtrasSpec.js` | `api/ApiClient/ApiClientErrorExtrasSpec.js` |
| `ApiClientSkipAuthRecoverySpec.js` | `api/ApiClient/ApiClientSkipAuthRecoverySpec.js` |
| `ApiErrorSpec.js` | `api/ApiErrorSpec.js` |
| `isSessionExpiredSpec.js` | `api/isSessionExpiredSpec.js` |
| `pickDefinedSpec.js` | `api/pickDefinedSpec.js` |

Import prefixes in the moved specs:
- `api/ApiClient/*Spec.js` (two levels deeper): `'../../../../assets/js/client/…'` becomes
  `'../../../../../../assets/js/client/…'`, with `api/` inserted for the moved sources
  (`client/api/ApiClient.js`, `client/api/ApiError.js`) while `client/auth/…` and
  `client/events/…` keep their folder; `'../../../support/…'` (`fakeWindow.js`,
  `fetchSequence.js`, including the multi-line import in `ApiClientSpec.js`) becomes
  `'../../../../../support/…'`.
- `api/*Spec.js` (one level deeper): `'../../../../assets/js/client/X.js'` becomes
  `'../../../../../assets/js/client/api/X.js'`. They have no support imports.

Other specs and support files that import the moved sources (replace
`assets/js/client/X.js` with `assets/js/client/api/X.js`; depth unchanged):
- `specs/assets/js/client/auth/AccountsClient/{AccountsClientSpec,AccountsClientAuthorizationRequestsSpec,AccountsClientPublicRoutesSpec}.js`,
  `auth/AdminClientSpec.js`, `bank/CalendarClientSpec.js`, `bank/TypedAccountsClientSpec.js`.
- 51 specs under `specs/assets/js/components/` importing `ApiError.js` (loginModal 2,
  accounts 2, admin 2, organizations 3, bank 42).
- `specs/support/{accountEditFormControllerExamples,fetchSequence,sessionExpiredError}.js`:
  `'../../assets/js/client/ApiError.js'` becomes `'../../assets/js/client/api/ApiError.js'`.

Do not change test behaviour, file names or spec content beyond import paths.

## Files to Change
- `frontend/specs/assets/js/client/*Spec.js` (6 files) — `git mv` and import depth fixes
- `frontend/specs/assets/js/client/auth/**`, `frontend/specs/assets/js/client/bank/**` (6 files) — import paths
- `frontend/specs/assets/js/components/**` (51 files) — `ApiError.js` import path
- `frontend/specs/support/{accountEditFormControllerExamples,fetchSequence,sessionExpiredError}.js` — `ApiError.js` import path
