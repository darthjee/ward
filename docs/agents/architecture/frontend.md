# Architecture — Frontend

React 19 + Vite, built and tested the same way regardless of backend language. Hash-based
routing, a `client/` HTTP layer, and a login/register/device-authorization modal already exist
(see "Auth flow" below). Each backend domain module gets a matching
`client/<Name>Client.js` and its own pages under `components/resources/<area>/pages/`.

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
      accounts/pages/          # AuthorizationRequests ("My account"), ResetPasswordLanding
      organizations/pages/     # OrganizationNew, OrganizationOverview, OrganizationEdit
      bank/                    # bank module (#49+); not `accounts/`, which is user accounts
        common/                #   shared bank pieces: amounts.js (parse/format money),
                               #   currencies.js, CurrencySelect, BankPagination, pageQuery.js,
                               #   dates.js, bankErrors.js, BankErrorAlert, ConfirmModal
        common/reconciliation/ #   reconcile mode, statements history, cleared marker and
                               #   warning badge (ReconciliationsClient in client/)
        accounts/pages/        #   BankAccountList, BankAccountDetail (+ ledger),
                               #   BankAccountNew, BankAccountEdit (+ controllers/, helpers/,
                               #   hooks/)
        debts/, investments/,  #   one folder per submenu, same shape; every bank page is
        providers/, bills/     #   described in docs/agents/modules/bank/ui/providers-and-bills.md
      admin/pages/             # AdminUsers.jsx (search, status filter, approve/deny via
                               #   users/ApproveUserButton.jsx, users/DenyUserButton.jsx),
                               #   AdminUserEdit.jsx
  client/                      # AccountsClient, AdminClient, ApiClient, ApiError,
                                #   OrganizationsClient, BankClient, AccountantClient,
                                #   BillsClient (the bank clients are context-aware),
                                #   AuthSession, AuthEvents, AuthStatus, LoginModalEvents,
                                #   PermissionEvents (403 → role refresh),
                                #   pickDefined.js (drops undefined keys from request bodies)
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
  support/jsx-loader.mjs
```

New application views should follow the shape already used above (`components/`, `client/`,
`utils/`) rather than inventing a new one — see `frontend.md` in `.claude/agents/` for the full
component-extraction conventions to apply as it grows.

## Auth flow

`client/AccountsClient.js` wraps every `auth` route the backend exposes — see
`docs/agents/modules/auth.md` for the request/response contract, not duplicated here:

- `register(fields)` — `POST /auth/register.json`
- `login({ username, password })` — `POST /auth/login.json`
- `refresh(refreshToken)` — `POST /auth/refresh.json`
- `logout(refreshToken)` — `DELETE /auth/logoff.json`
- `status(refreshToken)` — `POST /auth/status.json`
- `recover(email)` / `resetPassword(fields)` — `POST /auth/recover.json` / `POST /auth/reset-password.json`
- `createAuthorizationRequest(username)`, `pollAuthorizationRequest(uuid, pollToken)`,
  `listAuthorizationRequests()`, `authorizeAuthorizationRequest(uuid, password)`,
  `denyAuthorizationRequest(uuid)` — the device-authorization flow's five endpoints (see
  `docs/agents/modules/auth.md`'s "Device-authorization flow" section)

`register`/`login`/`refresh` and a winning `pollAuthorizationRequest` all persist the response's
`refreshToken` via `client/AuthSession.js` before resolving; `logout` clears it unconditionally,
even when the request itself fails, so the client-side session always ends. `AuthSession` is a
thin `localStorage` wrapper (`get`/`set`/`clear`/`isLoggedIn`) around a single key — the access
token itself is never touched by the frontend at all, since the backend sets it as an `httpOnly`
cookie (see `docs/agents/modules/auth.md`'s JWT/refresh-token flow).

`client/ApiClient.js` recovers from a `401` before surfacing it to callers: it
reads the stored refresh token, calls `POST /auth/refresh.json` directly (a plain internal
request, not through `AccountsClient`, to avoid a circular import), persists the renewed
`refreshToken`, and retries the original request exactly once. If there is no stored refresh
token, or the refresh call itself fails (invalid/expired/already-revoked refresh token) or the
retried request comes back `401` again, `ApiClient` treats the session as expired: it clears
`AuthSession`, opens the login modal in Password mode via `client/LoginModalEvents.js`, and
**rejects** the original call with the original (first) `401`'s `ApiError`, marked
`sessionExpired: true` (see "API errors" below). It never resolves `undefined`.

Every `ApiClient` method (`getJson`, `postJson`, `deleteJson`, `patchJson`) accepts a trailing
`{ skipAuthRecovery: true }` option. With it, a `401` skips the whole recovery above and rejects
as a plain `ApiError`, with no refresh request, no retry and no `AuthSession` or modal change.
`AccountsClient`'s `@Public()` methods — `register`, `login`, `refresh`, `status`, `recover`,
`resetPassword`, `createAuthorizationRequest` and `pollAuthorizationRequest` — all pass it,
since a `401` there is a real credential error (e.g. a wrong password), not an expired session.
The authenticated methods (e.g. `logout`) keep the default recovery.

### Login modal

`components/common/loginModal/LoginModal.jsx` is the single, route-independent entry point for
every auth interaction — standalone login/register pages no longer exist. It is opened/closed
via the shared `client/LoginModalEvents.js` bus (from the header, from `ApiClient`'s
session-expired handling above, or from `components/common/ModalRedirect.jsx`, which the
`#/login` and `#/register` hash routes resolve to so a direct link still opens the modal in the
right mode) and driven by `LoginModalController`/`useLoginModal`/`useDeviceCountdown`. Its modes:

- **Password** / **Register** — the classic username/password flows; both converge on the same
  success path: re-check `status.json` through `AuthStatus.refresh` (see "User approval" below),
  close the modal, redirect home. A `403 USER_DENIED` login shows **"This account has been
  denied access."** and a wrong password shows the backend's **"Invalid username or password"**
  (`LoginErrorMessages.forLogin` maps `error.code` to a frontend message, falling back to
  `error.message` for other codes, e.g. `401 UNAUTHORIZED`).
- **Recover** / **Set-new-password** — `AccountsClient.recover`/`resetPassword`; the modal stays
  open on a neutral/success result panel instead of redirecting.
- **Authorize-with-logged-device** — drives `AccountsClient.createAuthorizationRequest` then
  hands off to `utils/polling/AuthorizationRequestPoller.js`, which polls
  `pollAuthorizationRequest` on a 5s cadence until the request is approved, rejected
  (`denied`/`expired`/`logged`), or a `404` (`notFound`) is thrown; a winning `approved` poll
  converges on the same success path as Password/Register. The modal shows a waiting panel with a
  countdown (driven by a 1s ticker down to the request's `expiresAt`) while polling, then its own
  terminal panel.

The approving device reviews and resolves open requests from the "My account" page
(`components/resources/accounts/pages/AuthorizationRequests.jsx` +
`AuthorizationRequestsController`/`AuthorizationRequestsHelper`), which calls
`AccountsClient.listAuthorizationRequests`/`authorizeAuthorizationRequest`/
`denyAuthorizationRequest` — see `docs/agents/modules/auth.md` for the backend contract behind
all of this.

`components/common/header/Header.jsx` keeps `loggedIn`/`isAdmin`/`pending` state in sync with
the shared `client/AuthEvents.js` bus (via `useAuthEffect`, confirmed at mount time through
`HeaderController#checkStatus`, which delegates to `AuthStatus.refresh`) rather than only reading
`AuthSession.isLoggedIn()` once at render time, so it reacts to any auth-state change (login,
logout, or a winning device-authorization poll) independently of a page redirect. It shows a
Login nav link when logged out, a Logout action when logged in, and no auth links while the
session is pending approval. Logging out calls
`AccountsClient.logout` and redirects home regardless of whether the request succeeded, since
`AccountsClient.logout` already clears `AuthSession` unconditionally.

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

## User approval

The frontend side of [User approval](../modules/auth/user-approval.md):

- **`pending` on the auth bus**: `AuthEvents.emit(loggedIn, isAdmin = false, pending = false,
  userId = null)`; the event `detail` carries `pending` and `userId` (set only when logged in). While pending, `loggedIn` and `isAdmin` are `false`, and
  the header (`HeaderHelper`) renders **no auth links at all** (neither Login nor the logged-in
  menu); Log out is reachable from the awaiting-approval view.
- **`client/AuthStatus.js`**: `AuthStatus.refresh(client = AccountsClient)` is the single place
  that reads the stored refresh token, calls `status.json` and emits the result. Every re-check
  (header mount, after login/register, the awaiting-approval view) goes through it:

  | `status.json` answer | Stored refresh token | Emitted |
  |---|---|---|
  | `{ loggedIn: true, … }` | kept | `(true, isAdmin, false, userId)` |
  | `{ loggedIn: false, …, status: "pending" }` | **kept**, so an approval is picked up without a new login | `(false, false, true)` |
  | anything else (denied, revoked, expired, unknown) | cleared (`AuthSession.clear()`) | `(false, false, false)` |
  | — (no stored token) | — (no request) | `(false, false, false)` |

- **Re-check after login and register**: `LoginModalController`'s shared success handler (used
  by the Password, Register and approved-device modes) calls `AuthStatus.refresh` instead of
  emitting a logged-in state from the response, so `status.json` is the single source of the
  status.
- **Awaiting-approval view** (`components/common/awaitingApproval/`): `Header.jsx` wraps the
  page content in `AwaitingApprovalGate`, which renders `AwaitingApproval` instead of the
  children while `pending`. The view shows **"Awaiting approval"**, **"Your account is waiting
  for an administrator's approval."** and two buttons: **Check again**
  (`AwaitingApprovalController#checkAgain` → `AuthStatus.refresh`; on failure **"Could not
  check your account status, please try again."**) and **Log out** (the header's logout).
  `useWindowFocusRecheck` re-checks on every window **focus** while the view is shown — **no
  timer polling**, since `status.json` is never cached and hits the DB. Because `status.json`
  is passive, several open tabs each re-check on their own focus without logging each other
  out. A re-check answering `loggedIn: true` swaps back to the app with no new login; an
  anonymous answer (denied, expired) switches to the normal logged-out state, without saying the
  account was denied.
- **Admin users page** (`components/resources/admin/pages/AdminUsers.jsx`, its controller and
  helper): a **status filter** next to the search box (`All` sends no `status`; `Pending`,
  `Approved`, `Denied`), a **Status** column, an **Approve** button on `pending` rows only
  (`users/ApproveUserButton.jsx`) and a **Deny** button (`users/DenyUserButton.jsx`) hidden on
  the admin's own row (`user.id === currentUserId`) and on `denied` rows, behind
  `window.confirm('Deny this user? This is final and logs them out everywhere.')` — cancelling
  sends nothing. `AdminClient.searchUsers(q, status)` resolves `{ users, currentUserId }`;
  `approveUser(id)` / `denyUser(id)` resolve `{ user }`, and a successful action replaces the
  row with the returned user. A `403` (e.g. a demoted admin) redirects home; any other error
  (`422`, `404`, …) shows its `error.message` in the row's result area (`rowResults`); the existing per-row recovery and
  edit actions stay available for every status.

## Owner context (organizations)

The frontend side of [Organizations](../modules/auth/organizations.md). Every
user-or-organization-owned module (starting with `bank`) registers its routes once and
works in both contexts. This section covers only the cross-cutting mechanics; the bank pages
themselves are described in [Bank — UI](../modules/bank/ui.md).

- **UI paths**: Personal `#/<module>/...`, organization `#/orgs/:orgId/<module>/...`.
- **Router** (`utils/routing/`): `routes.js` holds three tables — `ROUTES_PERSONAL`
  (Personal-only, includes `/orgs/new`), `ROUTES_ORG_ONLY` (`/` overview, `/edit` rename) and
  `ROUTES_CONTEXT` (context-aware; modules add their own paths here, never mentioning `orgs`).
  `HashRouteResolver.resolve()` matches Personal-only routes first, then strips an
  `/orgs/<seg>` prefix (a malformed `<seg>` — outside `^[1-9][0-9]*$` or above 2147483647 —
  resolves to `not-found` with no request), then matches the rest against the org-only and
  context-aware tables; otherwise context-aware routes match as Personal; unknown paths fall
  back to `home`. It returns `{ page, context }`, `context` being `{ kind: 'personal' }` or
  `{ kind: 'organization', orgId }`. Pages read params with
  `Router.extractContextParams(pattern, hash)`, against the **stripped** path.
- **Helpers** (`utils/context/ownerContext.js`): `contextPath(context, '/x.json')` for API
  paths, `contextHash(context, '/x')` for hash links, `landingFor(context)` for the switch
  target (`#/` or `#/orgs/:orgId`). API clients take the context as an argument, never from
  global state.
- **Provider**: `AppHelper` wraps the header and page in `OwnerContextProvider`; read it with
  `useOwnerContext()`. `GET /orgs.json` is loaded once per session (after login or on load),
  refetched after a create or rename, and cleared on logout. Pages are keyed by context so
  moving between organizations remounts them.
- **Last used context** (`ContextStorage.js`, `entryResolution.js`): stored per user under
  `ward.context.<userId>` (org id only; every access in try/catch, unavailable storage means
  Personal). Applied only at the entry point (`''` or `#/`), after the org list loads, and only
  if the id is in the list — otherwise it is forgotten. Context-aware page visits and switcher
  picks update it; context-neutral pages do not. Logout does not clear it.
- **Switcher** (`header/contextSwitcher/`): left of the header after the brand; Personal, the
  organizations (active one checked, names truncated with the full name in `title`) and
  **+ Create organization**. Hidden while logged out or pending; shows an inline error when
  `/orgs.json` fails. Picking Personal stores it before navigating.
- **Section registry** (`SECTIONS_CONTEXT` in `routes.js`, `utils/routing/sectionTarget.js`):
  maps context-relative path prefixes to their section's list path. A switch made from a page
  whose stripped path matches a prefix (on a segment boundary) lands on that section's list in
  the new context (`switchTargetFor(hash)`); anything else lands on `landingFor`. The query
  string is dropped, and each switcher item's `href` uses the same target. Each module adds its
  own rows: `bank` registers `/bank/accounts`, `/bank/debts`, `/bank/investments` and
  `/bank/providers` (each mapping to its own list; the Providers prefix also covers the
  accountant hand-off page) and `/bank/calendar` (which also covers the month view and maps to
  the Calendar list), and maps `/bank/bills` to the Providers list, since the one-off bill
  pages have no list of their own.
- **Hash query** (`utils/routing/hashQuery.js`): `hashQuery` / `withHashQuery` read and write
  the `?...` part of the hash (e.g. the ledger's `?page=`, the list's `?archived=true`).
- **Pages**: `#/orgs/new`, `#/orgs/:orgId` (overview: name, role, Rename link) and
  `#/orgs/:orgId/edit`. A backend 404 or malformed id renders the generic `NotFound` view, which
  forgets that id if it was remembered. Names are always rendered as React text.

### Permissions (organization roles)

The frontend side of [Organizations → Roles](../modules/auth/organizations.md#roles).
The backend is the authority; the frontend only hides what the role cannot do.

- **Role on the owner context** — `buildOwnerContextValue` (`OwnerContextProvider.jsx`) adds
  `role` and `refreshRole`. `role` is `owner` in Personal, the active organization's `role`
  from `GET /orgs.json` in an organization, and `null` while loading or when the organization is
  not listed. There is no separate role request; `refreshRole` is the org-list refetch
  (`refreshOrgs`). `DEFAULT_OWNER_CONTEXT` has `role: null`.
- **`can(role, action)`** (`utils/permissions/orgPermissions.js`) mirrors the backend matrix,
  ranked `user` < `admin` < `owner`. It fails closed: an unknown or `null` role, or an unknown
  action, answers `false`.

  | Action (`ACTIONS`) | Min role |
  |---|---|
  | `WRITE` | `user` |
  | `UNDO_PAYMENT` | `admin` |
  | `EDIT_PAYMENT_TRANSACTION` | `admin` |
  | `MANAGE_ACCOUNTS` | `admin` |
  | `RENAME_ORGANIZATION` | `admin` |
  | `DELETE` | `admin` |

- **`useCan(action)`** (`ownerContext/hooks/useCan.js`) returns `can(role, action)` for the
  active context. `useManageAccountsGate()` (`bank/common/form/hooks/`) returns
  `{ forbidden, allowed }` for the account forms; `forbidden` is set only once the role is
  known.
- **Role refresh on 403** — `client/PermissionEvents.js` (window event
  `permission:forbidden`; `emitForbidden()`, `onForbidden(listener)` returning an unsubscribe).
  `ApiClient` emits it on any 403, before throwing the `ApiError`. The provider mounts
  `forbiddenRefreshEffect` with `refreshOrgs`, and an in-flight flag collapses a burst of 403s
  into one refresh. So a role changed mid-session is picked up on the next 403.
- **Hidden controls for `user`** (`admin` and `owner` see everything): the account list's New
  button and empty-list call to action; on an account, Edit / Rename, Archive / Unarchive
  (`MANAGE_ACCOUNTS`) and Delete (`DELETE`); the ledger's transaction Delete, and its Edit
  on payment-generated rows (`EDIT_PAYMENT_TRANSACTION`, read from each row's
  `payment_generated`; Edit stays on ordinary rows); the bill-history Undo and its column;
  provider-bill Delete; the bill form's Delete; the calendar's Undo on settled entries (Pay
  and Skip stay); the organization overview's Rename.
- **`PermissionDenied`** (`components/common/PermissionDenied.jsx`, a warning alert) — shown
  when a `user` opens by URL an admin-only page: the New and Edit pages of accounts, debts,
  investments and providers (the Edit page skips its load), and `#/orgs/:orgId/edit`. It
  renders nothing while `role` is `null`.

## API errors

Any failure from `client/ApiClient.js` rejects with a `client/ApiError.js`, built from
the backend's standard error body (`{ error: { code, message, details? }, statusCode, timestamp }`
— see `architecture/backend.md`'s `## Error responses` section for the format and the
status-to-code mapping):

- `status` — the HTTP status of the response.
- `message` — `error.message`, human-readable and safe to show in the UI. When the body carries
  none (empty or non-JSON body, e.g. a proxy-generated error page), it falls back to the
  response's `statusText`, then to `'Request failed'`, so it is never `undefined`.
- `code` — `error.code` (e.g. `USERNAME_TAKEN`, `EMAIL_TAKEN`, `VALIDATION_FAILED`, `NOT_FOUND`);
  prefer branching on it over matching `message` text. `undefined` when the body carries none.
- `details` — `error.details`, the full list of validation messages; only present on validation
  failures, `undefined` otherwise.
- `sessionExpired` — boolean, `false` by default; `true` only on the rejection `ApiClient` raises
  after a failed session recovery (see "Auth flow"). The `client/isSessionExpired.js` helper
  (`isSessionExpired(error)`) returns `true` only for an `ApiError` with this flag. Consumers
  use it, **not** `status === 401`, because a public-route `401` is a real error that must be
  shown.

**Consumers stay silent on session expiry**: the login modal is already open, so a
`sessionExpired` rejection is never shown as an error. The consumer resets its
pending/loading/confirm state and returns. In the bank pages, `classifyError` returns the
`sessionExpired` kind for it, and `runLoad` reports nothing.

A **403** also fires `PermissionEvents.emitForbidden()`, which refreshes the role (see
[Permissions](#permissions-organization-roles)). In the bank pages, `classifyError`
(`bank/common/bankErrors.js`) maps a 403 to the **`forbidden`** kind, with the message
`PERMISSION_DENIED_MESSAGE` ("You don't have permission to do this", exported by
`PermissionDenied.jsx`). `BankErrorAlert` renders it as a plain danger alert with **no Retry**
(Retry is only for the `transient` kind). The organization rename form shows the same message
on a 403.

## No Vite proxy to the backend

There is no Vite `server.proxy` config pointing at the backend — that's the Tent proxy's job
(see `architecture/proxy.md`), not Vite's. In dev, Tent forwards non-asset requests to the Vite
dev server for HMR; Vite itself never talks to the backend directly.

See `.claude/agents/frontend.md` for local dev commands, code conventions, and the JSX
extraction rules.
