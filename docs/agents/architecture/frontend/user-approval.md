# Architecture — Frontend → User approval

Part of the [Frontend architecture](../frontend.md).

## User approval

The frontend side of [User approval](../../modules/auth/user-approval.md):

- **`pending` on the auth bus**: `AuthEvents.emit(loggedIn, isAdmin = false, pending = false,
  userId = null)`; the event `detail` carries `pending` and `userId` (set only when logged in). While pending, `loggedIn` and `isAdmin` are `false`, and
  the header (`HeaderHelper`) renders **no auth links at all** (neither Login nor the logged-in
  menu); Log out is reachable from the awaiting-approval view.
- **`client/auth/AuthStatus.js`**: `AuthStatus.refresh(client = AccountsClient)` is the single place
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
