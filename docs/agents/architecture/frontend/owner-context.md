# Architecture — Frontend → Owner context

Part of the [Frontend architecture](../frontend.md).

## Owner context (organizations)

The frontend side of [Organizations](../../modules/auth/organizations.md). Every
user-or-organization-owned module (starting with `bank`) registers its routes once and
works in both contexts. This section covers only the cross-cutting mechanics; the bank pages
themselves are described in [Bank — UI](../../modules/bank/ui.md).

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
  accountant hand-off page), `/bank/categories` (its own list) and `/bank/calendar` (which also
  covers the month view and maps to the Calendar list), and maps `/bank/bills` to the Providers
  list, since the one-off bill pages have no list of their own.
- **Hash query** (`utils/routing/hashQuery.js`): `hashQuery` / `withHashQuery` read and write
  the `?...` part of the hash (e.g. the ledger's `?page=`, the list's `?archived=true`).
- **Pages**: `#/orgs/new`, `#/orgs/:orgId` (overview: name, role, Rename link) and
  `#/orgs/:orgId/edit`. A backend 404 or malformed id renders the generic `NotFound` view, which
  forgets that id if it was remembered. Names are always rendered as React text.

### Permissions (organization roles)

The frontend side of [Organizations → Roles](../../modules/auth/organizations.md#roles).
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
- **Role refresh on 403** — `client/events/PermissionEvents.js` (window event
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
  and Skip stay); the category list's New button, empty-list call to action and row actions
  (Edit and Archive / Unarchive follow `MANAGE_ACCOUNTS`, Delete follows `DELETE`); the
  organization overview's Rename.
- **`PermissionDenied`** (`components/common/PermissionDenied.jsx`, a warning alert) — shown
  when a `user` opens by URL an admin-only page: the New and Edit pages of accounts, debts,
  investments, providers and categories (the Edit page skips its load), and
  `#/orgs/:orgId/edit`. It renders nothing while `role` is `null`.
