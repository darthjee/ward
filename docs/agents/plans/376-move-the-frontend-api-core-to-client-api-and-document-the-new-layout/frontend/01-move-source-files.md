# Record baseline and move the source files

Before touching anything, run `docker-compose run --rm ward_fe yarn coverage` (or `yarn test`)
and record the number of specs run and the coverage summary; both go in the PR description.

Then `git mv` the four source files from `frontend/assets/js/client/` to
`frontend/assets/js/client/api/` and update every import of them in `frontend/assets/`.

Inside the moved files:
- `api/ApiClient.js`: `'./auth/AuthSession.js'` becomes `'../auth/AuthSession.js'`,
  `'./events/LoginModalEvents.js'` becomes `'../events/LoginModalEvents.js'`,
  `'./events/PermissionEvents.js'` becomes `'../events/PermissionEvents.js'`;
  `'./ApiError.js'` stays.
- `api/isSessionExpired.js`: `'./ApiError.js'` stays.
- `api/ApiError.js`, `api/pickDefined.js`: no imports.

Importers (the number of `../` does not change; insert `api/` after `client/` or after `../`):
- `client/auth/`: `AccountsClient.js`, `AdminClient.js` (`ApiClient`, `pickDefined`),
  `OrganizationsClient.js` (`ApiClient`): `'../ApiClient.js'` becomes `'../api/ApiClient.js'`,
  `'../pickDefined.js'` becomes `'../api/pickDefined.js'`.
- `client/bank/`: `AccountantClient.js`, `BankClient.js`, `BillsClient.js`, `CalendarClient.js`,
  `ProviderBillsClient.js`, `ReconciliationsClient.js`, `TransfersClient.js`,
  `TypedAccountsClient.js` (`ApiClient`) and `accountBodies.js` (`pickDefined`).
- `components/` (`.../client/X.js` becomes `.../client/api/X.js`):
  `common/forms/controllers/AccountEditFormController.js`,
  `common/ownerContext/controllers/OrgListController.js`,
  `resources/accounts/pages/controllers/AuthorizationRequestsController.js`,
  `resources/accounts/pages/controllers/MyAccountController.js`,
  `resources/admin/pages/controllers/AdminUsersController.js`,
  `resources/bank/providers/pages/controllers/AccountantHandoffController.js`,
  `resources/organizations/pages/controllers/OrganizationFormController.js`,
  `resources/organizations/pages/controllers/OrganizationLoader.js` (all `isSessionExpired`),
  and `resources/bank/common/bankErrors.js` (`ApiError`, `isSessionExpired`).

JSDoc: change `{@link module:client/ApiClient}` to `{@link module:client/api/ApiClient}` in
`client/auth/AuthSession.js`, `client/events/AuthEvents.js`, `client/events/LoginModalEvents.js`,
`client/events/PermissionEvents.js` and
`components/resources/accounts/pages/controllers/AuthorizationRequestsController.js`.

Recheck the importer list with a grep before editing; it was gathered at planning time.

## Files to Change
- `frontend/assets/js/client/{ApiClient,ApiError,isSessionExpired,pickDefined}.js` — `git mv` to `frontend/assets/js/client/api/`; fix `ApiClient.js` sibling-folder imports
- `frontend/assets/js/client/auth/{AccountsClient,AdminClient,OrganizationsClient}.js` — import paths
- `frontend/assets/js/client/auth/AuthSession.js` — JSDoc link
- `frontend/assets/js/client/events/{AuthEvents,LoginModalEvents,PermissionEvents}.js` — JSDoc link
- `frontend/assets/js/client/bank/*.js` (9 files listed above) — import paths
- `frontend/assets/js/components/**` (9 files listed above) — import paths (and JSDoc in `AuthorizationRequestsController.js`)
