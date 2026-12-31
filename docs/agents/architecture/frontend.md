# Architecture — Frontend

React 19 + Vite, built and tested the same way regardless of backend language. Hash-based
routing, a `client/` HTTP layer, and a login/register/device-authorization modal already exist
(see [Auth flow](frontend/auth-flow.md)). Each backend domain module gets a matching
`client/<module>/<Name>Client.js` and its own pages under `components/resources/<area>/pages/`.

## Stack

- React 19 + Bootstrap / react-bootstrap (no other UI kit)
- Vite (dev server on port 8080, `npm run build` outputs to `dist/`, matching the
  `docker_volumes/static` bind mount)
- Jasmine + c8 (tests/coverage), driven through a custom Node ESM loader
  (`specs/support/jsx-loader.mjs`) that transforms `.jsx` via Babel, stubs image/CSS imports,
  and shims `import.meta.env` for Node-based specs
- ESLint (flat config, `eslint.config.mjs`) — 2-space indent, single quotes, semicolons
  required, max complexity 10, max 300 lines/file, JSDoc required on public API

## Directory layout (current)

```
frontend/assets/js/
  App.jsx, main.jsx           # entry point — mounts App into #root
  components/
    AppController.js          # resolves the current route, renders the matching page
    common/
      header/                 # Header.jsx + controller/helper/hook — Login/Logout nav;
                              #   contextSwitcher/ — Personal / organization switcher;
                              #   bankMenu/ — Bank NavDropdown (BANK_MENU_ENTRIES)
      ownerContext/           # OwnerContextProvider.jsx, hooks/useOwnerContext.js,
                              #   hooks/useCan.js, controllers/OrgListController.js (org list
                              #   per session), controllers/forbiddenRefreshEffect.js
      PermissionDenied.jsx    # permission message for admin-only pages opened by URL
      notFound/NotFound.jsx   # generic Not-found view ("Go to Personal")
      awaitingApproval/       # AwaitingApprovalGate.jsx, AwaitingApproval.jsx + controllers/,
                              #   helpers/, hooks/useWindowFocusRecheck.js — pending-account view
      loginModal/             # LoginModal.jsx — route-independent, opened via LoginModalEvents
                              #   (controllers/LoginErrorMessages.js maps error codes to text)
      ModalRedirect.jsx       # #/login, #/register → open the modal in that mode
      forms/                  # shared account-edit form pieces: helpers/ (JSX),
                              #   controllers/AccountEditFormController.js (base class for
                              #   MyAccountController / AdminUserEditController) and
                              #   hooks/useAccountEditForm.js (shared state/handler wiring
                              #   for MyAccount / AdminUserEdit)
    resources/
      home/pages/Home.jsx
      accounts/pages/          # AuthorizationRequests ("My account"), ResetPasswordLanding,
                               #   MyAccount + BillReminderSettings (Bank reminder preference)
      organizations/pages/     # OrganizationNew, OrganizationOverview, OrganizationEdit
      bank/                    # bank module (#49+); not `accounts/`, which is user accounts
        common/                #   shared bank pieces: amounts.js (parse/format money),
                               #   currencies.js, CurrencySelect, BankPagination, pageQuery.js,
                               #   dates.js, bankErrors.js, BankErrorAlert, ConfirmModal
        common/reconciliation/ #   reconcile mode, statements history, cleared marker and
                               #   warning badge (ReconciliationsClient in client/bank/)
        accounts/pages/        #   BankAccountList, BankAccountDetail (+ ledger),
                               #   BankAccountNew, BankAccountEdit (+ controllers/, helpers/,
                               #   hooks/)
        debts/, investments/,  #   one folder per submenu, same shape; the bank pages are
        credit_cards/,         #   described in docs/agents/modules/bank/ui.md and its
        providers/, bills/     #   sub-docs
      admin/pages/             # AdminUsers.jsx (search, status filter, approve/deny via
                               #   users/ApproveUserButton.jsx, users/DenyUserButton.jsx),
                               #   AdminUserEdit.jsx
  client/                      # api/ (ApiClient, ApiError, isSessionExpired, pickDefined —
                                #   drops undefined keys from request bodies),
                                #   bank/ (BankClient, accountBodies, TypedAccountsClient,
                                #   TransfersClient, ReconciliationsClient, RemindersClient
                                #   (getReminders/updateReminders), AccountantClient,
                                #   BillsClient, ProviderBillsClient, CalendarClient; the
                                #   bank clients are context-aware),
                                #   auth/ (AccountsClient, AdminClient, AuthSession,
                                #   AuthStatus, OrganizationsClient),
                                #   events/ (AuthEvents, LoginModalEvents,
                                #   PermissionEvents (403 → role refresh))
  utils/
    routing/                   # Router, Route, HashRouteResolver, routes.js (route tables
                               #   + SECTIONS_CONTEXT), sectionTarget.js (switch target),
                               #   hashQuery.js (read/write the hash query string)
    context/                   # ownerContext.js (contextPath/contextHash/landingFor),
                               #   ContextStorage.js, entryResolution.js
    permissions/orgPermissions.js # ROLES, ACTIONS, can(role, action)
    polling/AuthorizationRequestPoller.js
    validation/                # fieldValidators, formValidators (shared client-side form rules)

frontend/specs/                # mirrors assets/js/ above, one spec per source file
                               #   (a source file with 2+ specs gets a spec folder, see
                               #   contributing.md)
  support/jsx-loader.mjs
```

New application views should follow the shape already used above (`components/`, `client/`,
`utils/`) rather than inventing a new one — see `frontend.md` in `.claude/agents/` for the full
component-extraction conventions to apply as it grows.

## Display locale

Each user can pick a display locale (*My account*, `LocaleSelect`) or *Browser default*.
`utils/locale/DisplayLocale.js` is a module-level store (`get`/`set`/`subscribe`);
`DisplayLocaleLoader` loads it via `AccountsClient.getAccount()` (`GET /auth/account.json`) on
login and clears it on logout (a late GET after logout is dropped; a failed GET keeps the browser
default); `useDisplayLocale` re-renders `App` on change. `utils/locale/locales.js` mirrors the
backend allowlist and must stay in sync. Every display `Intl` call (amounts, rates, month and
currency names) reads the store, and displayed ISO dates go through the calendar-safe
`formatDate` (UTC-based, so no day shift). Parsing, native date inputs, API values and the
accountant CSV are unaffected.

## Sub-docs

- [Auth flow](frontend/auth-flow.md) — session recovery, `401` handling, login modal
- [User approval](frontend/user-approval.md) — pending state and awaiting-approval UI
- [Owner context](frontend/owner-context.md) — organization switcher, `/orgs/<seg>` routing,
  role-based permissions
- [API errors](frontend/api-errors.md) — error classification and `sessionExpired`

## No Vite proxy to the backend

There is no Vite `server.proxy` config pointing at the backend — that's the Tent proxy's job
(see `architecture/proxy.md`), not Vite's. In dev, Tent forwards non-asset requests to the Vite
dev server for HMR; Vite itself never talks to the backend directly.

See `.claude/agents/frontend.md` for local dev commands, code conventions, and the JSX
extraction rules.
